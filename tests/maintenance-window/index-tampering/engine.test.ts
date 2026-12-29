import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  play,
  toAccess,
  finish,
  trimRd,
  apply,
  offer,
  chooseCards,
  assertReplay,
  definitionId,
} from "./fixture";

it("pays two credits and one action, privately moves the third card forward and steals only on normal access", () => {
  const f = fixture(),
    before = structuredClone(f.state),
    rd = before.corp.rd.slice();
  const poor = structuredClone(before);
  poor.runner.credits = 1;
  expect(getLegalActions(poor, "runner").some((a) => a.source === f.id)).toBe(
    false,
  );
  const offerBefore = offer(
    before,
    "runner",
    (a) => a.source === f.id && a.type === "play_event",
  );
  const poorHash = hashState(poor);
  const rejected = applyAction(poor, {
    matchId: poor.matchId,
    side: "runner",
    actionId: offerBefore.actionId,
    clientKnownStateVersion: poor.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(poor)).toBe(poorHash);
  let state = toAccess(play(before));
  expect(state.runner.credits).toBe(before.runner.credits - 2);
  expect(state.runner.clicks).toBe(before.runner.clicks - 1);
  expect(state.runner.heap).toContain(f.id);
  expect(state.run?.breach).toBeUndefined();
  expect(state.runner.scoreArea).toEqual(before.runner.scoreArea);
  expect(state.corp.rd).toEqual(rd);
  const inspected = rd.slice(0, 3);
  expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(inspected);
  const privateChoice = getPlayerView(state, "runner").pendingChoice!;
  expect(privateChoice.options.map((o) => [o.value, o.card?.instanceId, o.card?.known, o.card?.definitionId])).toEqual(
    inspected.map((id, index) => {
      const slot = `inspection-${index + 1}`;
      return [slot, slot, true, before.cardInstances[id]!.definitionId];
    }),
  );
  for (const id of inspected) expect(JSON.stringify(privateChoice)).not.toContain(id);
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const reconnect = structuredClone(state);
  const restoredChoice = getPlayerView(reconnect, "runner").pendingChoice!;
  const originalChoice = getPlayerView(state, "runner").pendingChoice!;
  const choiceContract = (choice: typeof originalChoice) => ({
    ...choice,
    options: choice.options.map(({ label: _label, ...option }) => option),
  });
  expect(choiceContract(restoredChoice)).toEqual(
    choiceContract(originalChoice),
  );
  const order = [rd[2]!, rd[0]!, rd[1]!];
  state = chooseCards(reconnect, order);
  expect(state.corp.rd).toEqual([...order, ...rd.slice(3)]);
  expect(state.run?.breach?.queue.map((e) => e.cardInstanceId)).toEqual([
    rd[2],
  ]);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.scoreArea).toEqual(before.runner.scoreArea);
  for (const id of rd.slice(0, 3)) {
    expect(
      JSON.stringify(
        getPlayerView(state, "corp").publicEvents.slice(before.eventLog.length),
      ),
    ).not.toContain(id);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  }
  state = finish(state);
  expect(state.runner.scoreArea).toContain(rd[2]);
  expect(state.randomCounter).toBe(before.randomCounter);
  assertReplay(before, state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  state = toAccess(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run?.successfulRunRdTopReorderCount).toBeUndefined();
  assertReplay(before, state);
});

it.each([0, 1, 2, 6])(
  "retains root and additional accesses with R&D size %s, beyond the three-card sorting limit",
  (size) => {
    const f = fixture(3);
    const root = addRezzedCorpRootForTest(
      f.state,
      definitionId("Red Herrings"),
      "rd",
      "index_root",
    );
    f.state.cardInstances[root]!.rezzed = false;
    f.state.cardInstances[root]!.faceup = false;
    trimRd(f.state, size);
    const before = structuredClone(f.state),
      rd = before.corp.rd.slice();
    let state = toAccess(play(before));
    if (size) {
      expect(state.run?.breach).toBeUndefined(); // Includes the root: no access precedes sorting.
      expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(
        rd.slice(0, 3),
      );
      state = chooseCards(state, rd.slice(0, 3).reverse());
    } else expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.rd).toEqual([
      ...rd.slice(0, 3).reverse(),
      ...rd.slice(3),
    ]);
    const queue = state.run!.breach!.queue;
    expect(queue[0]?.cardInstanceId).toBe(root);
    expect(
      queue.filter((e) => e.zone === "rd").map((e) => e.cardInstanceId),
    ).toEqual(state.corp.rd.slice(0, Math.min(4, size)));
    state = finish(state);
    expect(state.randomCounter).toBe(before.randomCounter);
    assertReplay(before, state);
  },
);

it.each(["stop", "jack_out", "redirect"] as const)(
  "grants no private ordering after %s",
  (mode) => {
    const f = fixture();
    const guard = addRezzedCorpIceForTest(
      f.state,
      mode === "redirect" ? 18 : 443,
      "rd",
      "index_guard",
    );
    if (mode === "jack_out") {
      f.state.cardInstances[guard]!.rezzed = false;
      f.state.cardInstances[guard]!.faceup = false;
    }
    // Deflector's existing target is a real remote.
    if (mode === "redirect")
      addRezzedCorpRootForTest(f.state, 7, "r1", "index_remote");
    const before = structuredClone(f.state),
      rd = before.corp.rd.slice();
    let state = play(before);
    if (mode === "jack_out") {
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "decline_rez"),
      );
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "jack_out"),
      );
    } else {
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "continue_run"),
      );
      state = toAccess(state);
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.rd).toEqual(rd);
    if (mode === "redirect") {
      expect(state.run?.attackedServerId).toBe("r1");
      expect(state.run?.successfulRunRdTopReorderCount).toBeUndefined();
    } else expect(state.run).toBeUndefined();
    assertReplay(before, state);
  },
);

it("rejects incomplete, duplicate, foreign, stale and wrong-side permutations atomically with side-safe errors", () => {
  const state = toAccess(play(fixture().state)),
    c = state.pendingChoice!;
  const ids = state.corp.rd.slice(0, 3),
    action = offer(state, "runner", (a) => a.type === "resolve_choice");
  const originalHash = hashState(state);
  for (const selectedOptionIds of [
    ids.slice(0, 2),
    [ids[0]!, ids[0]!, ids[2]!],
    [ids[0]!, ids[1]!, state.corp.rd[3]!],
  ]) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: c.choiceId, selectedOptionIds },
    });
    expect(r.ok).toBe(false);
    if (!r.ok)
      for (const id of ids) expect(JSON.stringify(r.error)).not.toContain(id);
    expect(hashState(state)).toBe(originalHash);
  }
  for (const mode of ["side", "stale"] as const) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: mode === "side" ? "corp" : "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion - (mode === "stale" ? 1 : 0),
      selectedChoices: { choiceId: c.choiceId, selectedOptionIds: ids },
    });
    expect(r.ok).toBe(false);
    expect(hashState(state)).toBe(originalHash);
  }
});
