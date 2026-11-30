import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  activation,
  apply,
  assertReplay,
  choose,
  chooseCards,
  fixture,
  hasActivation,
  offer,
  runRemote,
  toRunner,
  trimRd,
} from "./fixture";

it("privately reorders four, draws the chosen top card, and repeats for another action", () => {
  const f = fixture(),
    before = structuredClone(f.state);
  const rd = before.corp.rd.slice(),
    hq = before.corp.hq.slice();
  let state = apply(before, activation(before, f.source));
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.corp.credits).toBe(before.corp.credits);
  expect(state.corp.hq).toEqual(hq);
  expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([
    0, 1, 2, 3, 4,
  ]);
  expect(state.pendingChoice?.options.some((o) => o.metadata)).toBe(false);
  state = choose(state, "count_4");
  const order = [rd[2]!, rd[0]!, rd[3]!, rd[1]!];
  expect(state.pendingChoice?.selectionOrdering).toBe("ordered");
  expect(
    getPlayerView(state, "corp").pendingChoice?.options.map(
      (o) => o.card?.instanceId,
    ),
  ).toEqual(rd.slice(0, 4));
  const reconnected = structuredClone(state);
  expect(getPlayerView(reconnected, "corp").pendingChoice).toEqual(
    getPlayerView(state, "corp").pendingChoice,
  );
  expect(getPlayerView(reconnected, "runner").pendingChoice).toBeUndefined();
  state = chooseCards(state, order);
  expect(state.corp.hq).toEqual([...hq, order[0]]);
  expect(state.corp.rd).toEqual([...order.slice(1), ...rd.slice(4)]);
  expect(state.corpHandArchiveSequence).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();

  const secondRd = state.corp.rd.slice();
  state = apply(state, activation(state, f.source));
  state = choose(state, "count_2");
  state = chooseCards(state, [secondRd[1]!, secondRd[0]!]);
  expect(state.corp.hq.at(-1)).toBe(secondRd[1]);
  expect(state.corp.rd).toEqual([secondRd[0], ...secondRd.slice(2)]);
  expect(state.corp.clicks).toBe(before.corp.clicks - 2);
  expect(state.corp.credits).toBe(before.corp.credits);
  expect(state.randomCounter).toBe(before.randomCounter);
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const events = getPlayerView(state, "runner").publicEvents.slice(
    getPlayerView(before, "runner").publicEvents.length,
  );
  for (const id of rd.slice(0, 4))
    expect(JSON.stringify(events)).not.toContain(id);
  assertReplay(before, state);
});

it.each([
  [0, 0],
  [1, 1],
  [3, 3],
  [6, 2],
  [6, 0],
])(
  "uses only the chosen prefix: R&D size %s, look count %s; empty R&D still draws and loses",
  (size, count) => {
    const f = fixture();
    trimRd(f.state, size!);
    const before = structuredClone(f.state),
      rd = before.corp.rd.slice();
    let state = apply(before, activation(before, f.source));
    if (size) state = choose(state, `count_${count}`);
    const order = rd.slice(0, count).reverse();
    if (count! > 1) {
      expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(
        rd.slice(0, count),
      );
      state = chooseCards(state, order);
    }
    const reordered = [...order, ...rd.slice(count)];
    expect(state.corp.rd).toEqual(reordered.slice(1));
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.winner).toBe(size ? null : "runner");
    if (size) expect(state.corp.hq.at(-1)).toBe(reordered[0]);
    expect(state.corpHandArchiveSequence).toBeUndefined();
    assertReplay(before, state);
  },
);

it("rejects foreign, missing, duplicate and stale private choices without mutation or identity disclosure", () => {
  const f = fixture();
  let state = apply(f.state, activation(f.state, f.source));
  const beforeCount = state;
  state = choose(state, "count_4");
  const ids = state.corp.rd.slice(0, 4),
    c = state.pendingChoice!;
  const action = offer(state, "corp", (a) => a.type === "resolve_choice");
  const originalHash = hashState(state);
  for (const selectedOptionIds of [
    ids.slice(0, 3),
    [ids[0]!, ids[0]!, ids[2]!, ids[3]!],
    [...ids.slice(0, 3), state.corp.rd[4]!],
  ]) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: c.choiceId, selectedOptionIds },
    });
    expect(result.ok).toBe(false);
    if (!result.ok)
      for (const id of ids)
        expect(JSON.stringify(result.error)).not.toContain(id);
    expect(hashState(state)).toBe(originalHash);
  }
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: beforeCount.stateVersion,
    selectedChoices: { choiceId: c.choiceId, selectedOptionIds: ids },
  });
  expect(stale.ok).toBe(false);
  const wrongSide = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: c.choiceId, selectedOptionIds: ids },
  });
  expect(wrongSide.ok).toBe(false);
  expect(hashState(state)).toBe(originalHash);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
});

it("uses the ordinary draw pipeline with Strategic Planning Group, including deckout", () => {
  const f = fixture(true),
    before = structuredClone(f.state),
    rd = before.corp.rd.slice();
  let state = apply(before, activation(before, f.source));
  state = choose(state, "count_4");
  state = chooseCards(state, [rd[2]!, rd[0]!, rd[3]!, rd[1]!]);
  expect(state.pendingChoice?.source).toContain(
    "strategic_planning_group_draw",
  );
  expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([
    rd[2],
    rd[0],
  ]);
  state = choose(
    state,
    state.pendingChoice!.options.find((o) => o.value === rd[0])!.id,
  );
  expect(state.corp.hq).toContain(rd[2]);
  expect(state.corp.hq).not.toContain(rd[0]);
  expect(state.corp.rd.at(-1)).toBe(rd[0]);
  expect(state.corp.hq.length).toBe(before.corp.hq.length + 1);
  expect(state.pendingCorpDraw).toBeUndefined();
  expect(state.corpHandArchiveSequence).toBeUndefined();
  assertReplay(before, state);

  const short = fixture(true);
  trimRd(short.state, 1);
  const shortBefore = structuredClone(short.state);
  state = apply(shortBefore, activation(shortBefore, short.source));
  state = choose(state, "count_1");
  expect(state.winner).toBe("runner");
  assertReplay(shortBefore, state);
});

it("requires an operational source, an action and the Corp main phase; ordinary access trash costs 3", () => {
  const f = fixture();
  for (const status of ["unrezzed", "no_action"] as const) {
    const state = structuredClone(f.state);
    if (status === "unrezzed") state.cardInstances[f.source]!.rezzed = false;
    if (status === "no_action") state.corp.clicks = 0;
    expect(hasActivation(state, f.source)).toBe(false);
  }
  let state = toRunner(f.state);
  expect(hasActivation(state, f.source)).toBe(false);
  const before = structuredClone(state);
  state = runRemote(state, f.source);
  expect(hasActivation(state, f.source)).toBe(false);
  const trash = offer(state, "runner", (a) => a.type === "trash_accessed_card");
  const credits = state.runner.credits;
  state = apply(state, trash);
  expect(state.runner.credits).toBe(credits - 3);
  expect(state.corp.archives).toContain(f.source);
  expect(hasActivation(state, f.source)).toBe(false);
  assertReplay(before, state);
});
