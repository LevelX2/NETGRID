import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  clytonFixture,
  clytonRunnerDeck,
} from "../../../../../tests/cards/clyton/fixture";
it("finds a low-cost discard to remove an active debit and compares a more expensive discard", () => {
  const f = clytonFixture({ activeDebit: true });
  for (const id of f.state.runner.rig.programs.slice()) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  f.state.runner.memoryUsed = 0;
  for (const id of f.state.runner.grip.slice()) {
    if ([f.cheap, f.equal, f.above].includes(id)) continue;
    removeFromAllZones(f.state, id);
    f.state.runner.stack.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  f.state.runner.credits = 1;
  f.state.runner.clicks = 1;
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "clyton-native",
      side: "runner",
      cards: clytonRunnerDeck,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const targetRef = f.state.cardInstances[f.debit]!.publicInstallation;
  expect(targetRef).toBeDefined();
  expect(targetRef).not.toBe(f.debit);
  const a = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(a).toMatchObject({
    source: f.source,
    payload: { targetCardId: targetRef },
  });
  expect(Number(a?.payload?.runnerRootTrashDiscardPrice)).toBe(1);
  const native = getLegalActions(f.state, "runner").filter(
    (offer) => offer.actionId === a!.actionId,
  );
  expect(native).toHaveLength(1);
  expect(native[0]).toMatchObject({
    source: a!.source,
    costs: a!.costs,
    payload: {
      targetCardId: f.debit,
      runnerRootTrashDiscardId: a!.payload?.runnerRootTrashDiscardId,
    },
  });
  const before = hashState(f.state);
  const oldId = a!.actionId.slice(0, -targetRef!.length) + f.debit;
  expect(oldId).not.toBe(a!.actionId);
  const rejected = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: oldId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(f.state)).toBe(before);
  const alternative = input.legalActions.find(
    (a) =>
      a.source === f.source &&
      a.payload?.targetCardId === targetRef &&
      a.payload?.runnerRootTrashDiscardId === f.above,
  )!;
  for (const id of [a!.actionId, alternative.actionId]) {
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: id,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    const s = result.state;
    expect(s.corp.archives).toContain(f.debit);
    expect(s.runner.credits).toBe(f.state.runner.credits);
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  }
});
