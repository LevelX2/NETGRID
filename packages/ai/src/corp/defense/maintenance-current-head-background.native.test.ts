import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { hashState } from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessMaintenancePreparation } from "./maintenance-preparation";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/maintenance-current-head-274.json", import.meta.url),
    "utf8",
  ),
);
afterEach(resetResidentPlanPortfolioMemory);

it("retains actual receiver prerequisites when background projection is unavailable and obtains a normal completion route", () => {
  const state: GameState = structuredClone(fixture.state);
  const before = hashState(state);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  const action = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === "c3v9",
  )!;
  expect(action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unmodeled_background_transition",
    currentReceiverIds: ["c3k5"],
    currentReceiverFunctions: [
      {
        cardInstanceId: "c3k5",
        definitionId: 576,
        kind: "fort_ice_swap",
        active: false,
        hqIceIds: [],
      },
    ],
    currentCost: { clicks: 0, credits: 1 },
    currentPreparationExpenses: {
      clicks: 0,
      credits: 1,
      remainingRezCredits: 0,
    },
  });
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
  expect(assessMaintenancePreparation(input, candidate, [])!.currentHead).toEqual({
    status: "deferred",
    reason: "receiver_current_function_has_no_prerequisites_or_bound_support",
  });
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe("c9");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: 274,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(hashState(state)).toBe(before);
});
