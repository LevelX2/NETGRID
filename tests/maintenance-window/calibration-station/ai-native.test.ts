import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedDefenseInstallSubtype } from "../../../packages/ai/src/corp/defense/install-subtype";
import { fixture, install } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it("chooses the real mandatory private installation subtype through the native Defense plan and applies it", () => {
  const f = fixture(),
    installed = install(f.s),
    before = structuredClone(installed.s);
  const input = buildAiDecisionInput(before, "corp", {
    difficulty: "hard",
    decisionId: "calibration-choice-native",
    ownDeckSnapshot: {
      deckSnapshotId: f.corpDeck.id,
      side: "corp",
      cards: f.corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedStep).toBeDefined();
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: before.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(decision.selectedChoices).toMatchObject({
    choiceId: before.pendingChoice!.choiceId,
    selectedOptionIds: ["wall"],
  });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(() =>
    selectedDefenseInstallSubtype(input, action, undefined),
  ).toThrow();
  const result = applyAction(before, {
    matchId: before.matchId,
    side: "corp",
    actionId: decision.actionId,
    clientKnownStateVersion: before.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.cardInstances[installed.source]!.selectedSubtype).toBe(
    "wall",
  );
  expect(result.state.pendingChoice).toBeUndefined();
  const replay = replayEvents(
    before,
    result.state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(result.state));
});
