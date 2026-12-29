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

it("privately reorders three, draws the chosen top card, and repeats for another action", () => {
  const f = fixture(),
    before = structuredClone(f.state);
  const rd = before.corp.rd.slice(),
    hq = before.corp.hq.slice();
  let state = apply(before, activation(before, f.source));
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.corp.credits).toBe(before.corp.credits);
  expect(state.corp.hq).toEqual(hq);
  expect(state.pendingChoice?.kind).toBe("select_cards");
  expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(
    rd.slice(0, 3),
  );
  const order = [rd[2]!, rd[0]!, rd[1]!];
  expect(state.pendingChoice?.selectionOrdering).toBe("ordered");
  expect(
    getPlayerView(state, "corp").pendingChoice?.deckTopOrderPresentation,
  ).toEqual({ deck: "rd", drawCount: 1 });
  expect(
    getPlayerView(state, "corp").pendingChoice?.options.map(
      (o) => o.card?.instanceId,
    ),
  ).toEqual(rd.slice(0, 3));
  const reconnected = structuredClone(state);
  const restoredChoice = getPlayerView(reconnected, "corp").pendingChoice!;
  const originalChoice = getPlayerView(state, "corp").pendingChoice!;
  const choiceContract = (choice: typeof originalChoice) => ({
    ...choice,
    options: choice.options.map(({ label: _label, ...option }) => option),
  });
  expect(choiceContract(restoredChoice)).toEqual(
    choiceContract(originalChoice),
  );
  expect(getPlayerView(reconnected, "runner").pendingChoice).toBeUndefined();
  state = chooseCards(state, order);
  expect(state.corp.hq).toEqual([...hq, order[0]]);
  expect(state.corp.rd).toEqual([...order.slice(1), ...rd.slice(3)]);
  expect(state.corpHandArchiveSequence).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();

  const secondRd = state.corp.rd.slice();
  state = apply(state, activation(state, f.source));
  expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(
    secondRd.slice(0, 3),
  );
  state = chooseCards(state, [
    secondRd[1]!,
    secondRd[0]!,
    secondRd[2]!,
  ]);
  expect(state.corp.hq.at(-1)).toBe(secondRd[1]);
  expect(state.corp.rd).toEqual([secondRd[0], ...secondRd.slice(2)]);
  expect(state.corp.clicks).toBe(before.corp.clicks - 2);
  expect(state.corp.credits).toBe(before.corp.credits);
  expect(state.randomCounter).toBe(before.randomCounter);
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const events = getPlayerView(state, "runner").publicEvents.slice(
    getPlayerView(before, "runner").publicEvents.length,
  );
  for (const id of rd.slice(0, 3))
    expect(JSON.stringify(events)).not.toContain(id);
  assertReplay(before, state);
});

it.each([0, 1, 2, 3, 4, 6])(
  "automatically uses all available top cards up to three at R&D size %s; empty R&D still draws and loses",
  (size) => {
    const f = fixture();
    trimRd(f.state, size);
    const before = structuredClone(f.state),
      rd = before.corp.rd.slice();
    let state = apply(before, activation(before, f.source));
    const count = Math.min(3, size);
    const order = rd.slice(0, count).reverse();
    if (count > 1) {
      expect(state.corp.hq).toEqual(before.corp.hq);
      expect(state.pendingChoice).toMatchObject({
        kind: "select_cards",
        selectionOrdering: "ordered",
        minSelections: count,
        maxSelections: count,
      });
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
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corpHandArchiveSequence).toBeUndefined();
    assertReplay(before, state);
  },
);

it("rejects foreign, missing, duplicate and stale private choices without mutation or identity disclosure", () => {
  const f = fixture();
  const state = apply(f.state, activation(f.state, f.source));
  const ids = state.corp.rd.slice(0, 3),
    c = state.pendingChoice!;
  const action = offer(state, "corp", (a) => a.type === "resolve_choice");
  const originalHash = hashState(state);
  for (const selectedOptionIds of [
    [],
    ["count_0"],
    ids.slice(0, 2),
    [ids[0]!, ids[0]!, ids[2]!],
    [...ids.slice(0, 2), state.corp.rd[3]!],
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
    clientKnownStateVersion: f.state.stateVersion,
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
  state = chooseCards(state, [rd[2]!, rd[0]!, rd[1]!]);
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
