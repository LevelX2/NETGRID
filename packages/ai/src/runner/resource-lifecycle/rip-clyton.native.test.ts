import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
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
  const decision = chooseAiAction(
    buildAiDecisionInput(f.state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "clyton-native",
        side: "runner",
        cards: clytonRunnerDeck,
      },
    }),
  );
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const a = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === decision.actionId,
  );
  expect(a).toMatchObject({
    source: f.source,
    payload: { targetCardId: f.debit },
  });
  expect(Number(a?.payload?.runnerRootTrashDiscardPrice)).toBe(1);
  const alternative = getLegalActions(f.state, "runner").find(
    (a) =>
      a.source === f.source &&
      a.payload?.targetCardId === f.debit &&
      a.payload?.runnerRootTrashDiscardId === f.above,
  )!;
  for (const id of [a!.actionId, alternative.actionId]) {
    const s = apply(f.state, "runner", (a) => a.actionId === id);
    expect(s.corp.archives).toContain(f.debit);
    expect(s.runner.credits).toBe(f.state.runner.credits);
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  }
});
