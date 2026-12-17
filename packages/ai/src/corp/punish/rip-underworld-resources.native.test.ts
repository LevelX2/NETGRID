import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  underworldDeck,
  underworldFixture,
} from "../../../../../tests/cards/underworld-resources/fixture";
it("prefers removing a visible established draw engine to a random discarded program, and executes both actual modes", () => {
  const f = underworldFixture({ credits: 9 });
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "underworld-native",
      side: "corp",
      cards: underworldDeck,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    getLegalActions(f.state, "corp").find(
      (a) => a.actionId === decision.actionId,
    ),
  ).toMatchObject({
    source: f.op,
    payload: { runnerPublicZoneMode: "trash_resource", targetCardId: f.unique },
  });
  const chosen = apply(
    f.state,
    "corp",
    (a) => a.actionId === decision.actionId,
  );
  const alternate = apply(
    f.state,
    "corp",
    (a) =>
      a.source === f.op &&
      a.payload?.runnerPublicZoneMode === "remove_heap" &&
      a.payload?.targetCardId === f.heap,
  );
  expect(chosen.runner.heap).toContain(f.unique);
  expect(alternate.specialZones?.removedFromGame).toContain(f.heap);
  for (const s of [chosen, alternate]) {
    expect(s.corp.badPublicity).toBe(2);
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  }
});
