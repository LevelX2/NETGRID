import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { applyAction, replayEvents, validateGameState } from "@netgrid/engine";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";
import type { AiSimulationDecisionCheckpointCapture } from "../../simulation/ai-simulation-config";
import { assessMaintenancePreparation } from "./maintenance-preparation";

// Byte-exact original decision from normal development game 987-1, action 3,
// source 6dacab6f41f4a782af10e6cda8cae10ac6968a59. No fabricated offer/quote.
const original = JSON.parse(
  readFileSync(
    new URL(
      "./test-fixtures/switchyard-maintenance-original-987-1.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as AiSimulationDecisionCheckpointCapture;
afterEach(resetResidentPlanPortfolioMemory);

it("requires conditional access-protection evidence only for that actual function family", () => {
  const { input } = structuredClone(original);
  const action = input.legalActions.find(
    (action) => action.actionId === "cc.c411.new_remote.c411",
  )!;
  expect(action).toMatchObject({
    type: "install_card",
    source: "c411",
    costs: [{ clicks: 1 }],
  });
  expect(action.corpMaintenancePreparationQuote).toBeUndefined();
  expect(
    planningCardByDefinitionId(652)?.engine.maintenance?.repair,
  ).toBeDefined();
  expect(
    planningCardByDefinitionId(652)?.engine.maintenance?.accessProtection,
  ).toBeUndefined();
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const candidate = candidates.find(
    (candidate) => candidate.actionId === action.actionId,
  )!;
  expect(candidate.sourceDefinitionId).toBe(652);
  expect(assessMaintenancePreparation(input, candidate, [])).toBeUndefined();
});

it("runs the cold original actor through its normal Defense plan, step, route and Engine application", () => {
  const { input, state } = structuredClone(original);
  expect(validateGameState(state)).toMatchObject({ ok: true });
  expect(state.stateVersion).toBe(3);
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  const decision = chooseAiAction(input);
  expect(decision.selectionKind).toBe("direct");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.selectedStep!.stepId).toMatch(/:allocate$/);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(plan.executionOrigin).toMatchObject({
    rootPlanInstanceId: plan.rootPlanInstanceId,
    leafPlanInstanceId: plan.selectedStep!.planInstanceId,
    stateVersion: state.stateVersion,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toMatchObject({ ok: true });
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length)).ok,
  ).toBe(true);
});
