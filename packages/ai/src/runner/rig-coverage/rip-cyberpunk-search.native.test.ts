import { createGameAfterSetup } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  applyNativeAuditAction,
  nativeRunnerAuditFrame,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { coverageSupportActionIds } from "./coverage-support";

it("keeps a native Cyberpunk-only search out of Wall coverage without removing the legal search", () => {
  const runnerDeck = {
    ...ORIGINALSET_DEFAULT_DECKS.runner,
    cards: [1213, 1179, 326, 1258, 1261, 1262, 595].map((id) => ({
      id,
      quantity: id === 595 ? 12 : 1,
    })),
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-cyberpunk-search-not-wall-coverage",
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(1213)
    .withRunnerCardInGrip(326)
    .withRunnerCredits(12)
    .withRunnerClicks(4);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "native-cyberpunk-search",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const frame = nativeRunnerAuditFrame(state);
  const event = input.legalActions.find(
    (a) =>
      a.type === "play_event" &&
      state.cardInstances[a.source]?.definitionId === 1213,
  )!;
  const programTutor = input.legalActions.find(
    (a) =>
      state.cardInstances[a.source]?.definitionId === 326 &&
      a.type === "play_event",
  )!;
  expect(event).toBeDefined();
  expect(programTutor).toBeDefined();
  const support = coverageSupportActionIds(
    input,
    frame.actionCandidates,
    input.ownDeckCapabilities!,
    "breaker_wall",
  );
  expect(support.directSearchActionIds).not.toContain(event.actionId);
  expect(support.directSearchActionIds).toContain(programTutor.actionId);
  const after = applyNativeAuditAction(state, event);
  expect(after.pendingChoice?.cardSearchPresentation?.selectableFilter).toBe(
    "cyberpunk_resource",
  );
  expect(
    after.pendingChoice?.options.filter((o) => o.selectable !== false),
  ).toHaveLength(3);
});
