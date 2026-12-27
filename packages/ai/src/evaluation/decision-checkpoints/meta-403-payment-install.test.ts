import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { bindCurrentFortIceTrashQuotes } from "../../test-fixtures/current-fort-ice-trash-quote.test-support";
import { bindSyntheticAgendaStealQuotes } from "../../agenda-steal-quotes.test-support";
import { describe, expect, it } from "vitest";
import sequence from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-payment-install-sequence.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerPaymentInstallSetups } from "../../plans/runner-payment-install-planning";
import { searchFundingRoutes } from "../../plans/funding-route";
import { createRunnerCreditDemand } from "../../plans/credit-demand";
import { runnerFundingRouteCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import { runnerFundingPaymentWindowQuote } from "../../runtime/runner-funding-payment-window-quote";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function fixture(index = 0) {
  const fixture = currentStoredAiInputs(sequence[index]) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  // Explicit current companion: no public steal surcharge or known agenda.
  bindSyntheticAgendaStealQuotes(fixture.input, "r1", 0, {});
  bindCurrentFortIceTrashQuotes(fixture.input);
  return fixture;
}
function candidates(input: AiDecisionInputWithDeckCapabilities) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}

describe("SP-286 prospective payment setup for the exact run", () => {
  it.each([
    [0, "gain_credit", "runner.economy"],
    [1, "install_card", "runner.economy"],
    [2, "start_run", "runner.contest_remote"],
  ] as const)(
    "rematerializes Engine state %i as %s under the same contest",
    (index, type, executor) => {
      const { input, runtime } = fixture(index);
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        runtime,
      );
      const result = chooseAiAction(input);
      const action = input.legalActions.find(
        (entry) => entry.actionId === result.actionId,
      )!;
      expect(action.type).toBe(type);
      expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
      expect(result.fallbackUsed).toBe(false);
      expectCurrentPlanBinding(input, result, {
        root: "runner.contest_remote",
        executor,
        target: { kind: "server", id: "r1" },
      });
      const execution = result.decisionDebug!.planFirstDecision!;
      expect(execution.selectedPlan).toMatchObject({
        instanceId: execution.leafExecutorInstanceId,
        moduleId: executor,
      });
      if (index === 1) expect(action.source).toBe(input.playerView.own.gripOrHq.find(card => card.definitionId === 191)!.instanceId);
      if (index === 2) expect(action.actionId).toBe(currentOffer(input, "start_run", "r1").actionId);
    },
  );

  it.each(["hidden", "unquoted", "not_legal", "wrong_source"] as const)(
    "rejects a %s install projection",
    (mode) => {
      const { input } = fixture();
      const actions = candidates(input);
      const setup = runnerPaymentInstallSetups(input, actions)[0]!;
      expect(setup.netPaymentGain).toBe(3);
      const action = actions.find(
        (entry) => entry.actionId === setup.actionId,
      )!;
      if (mode === "hidden")
        input.playerView.own.gripOrHq.find(
          (card) => card.instanceId === setup.sourceCardInstanceId,
        )!.known = false;
      if (mode === "unquoted") action.costProfile.costKnownStatus = "unknown";
      if (mode === "not_legal")
        input.legalActions = input.legalActions.filter(
          (entry) => entry.actionId !== setup.actionId,
        );
      if (mode === "wrong_source")
        action.sourceCardInstanceId = "different-instance";
      expect(runnerPaymentInstallSetups(input, actions)).toEqual([]);
    },
  );

  it("counts the once-only payment for its run, without turning it into setup cash", () => {
    const { input } = fixture();
    const actions = candidates(input);
    const setups = runnerPaymentInstallSetups(input, actions);
    const funding = actions.filter(
      (entry) =>
        runnerFundingRouteCandidateIsMaterializable(entry) ||
        setups.some((setup) => setup.actionId === entry.actionId),
    );
    const route = (
      currentCredits: number,
      targetCredits: number,
      remainingClicks: number,
      purpose: "current_run" | "phase_reserve" = "current_run",
    ) =>
      searchFundingRoutes({
        demand: createRunnerCreditDemand({
          demandId: "bound-run",
          sourcePlanId: "test:current-r1-funding-parent",
          purpose,
          priority: "acute_hard_plan_blocker",
          hardness: "hard",
          deadline: "end_of_current_turn",
          currentCredits,
          targetCredits,
          acceptedCreditRestrictions: ["general", "restricted"],
        }),
        candidates: funding,
        paymentWindowSetups: [...setups, ...setups],
        remainingClicks,
        maxSteps: 5,
      }).bestRoute;
    expect(route(10, 14, 3)).toMatchObject({
      status: "covered_guaranteed",
      totalClickCost: 2,
      projectedCredits: 14,
      projectedGeneralCredits: 10,
    });
    const exact = route(10, 14, 3);
    expect(runnerFundingPaymentWindowQuote(exact, setups)).toEqual({
      creditGain: 4,
      installedCardIds: ["c16h"],
    });
    expect(runnerFundingPaymentWindowQuote(exact, [])).toBeUndefined();
    for (const boundary of [
      "identity",
      "amount",
      "activation",
      "restriction",
      "timing",
      "install_cost",
      "missing_install",
      "duplicate",
      "liquid_mismatch",
    ]) {
      const altered = structuredClone(exact);
      const index = altered.steps.findIndex(
        (step) => step.kind === "future_projection",
      );
      const payment = altered.steps[index]!;
      if (boundary === "identity") payment.projectionId = "another-capability";
      if (boundary === "amount") payment.netLiquidCreditGain++;
      if (boundary === "activation") payment.creditCost++;
      if (boundary === "restriction") payment.creditRestriction = "general";
      if (boundary === "timing") payment.ownTurnOffset = 1;
      if (boundary === "install_cost") altered.steps[index - 1]!.creditCost++;
      if (boundary === "missing_install") altered.steps.splice(index - 1, 1);
      if (boundary === "duplicate")
        altered.steps.push(
          ...structuredClone(altered.steps.slice(index - 1, index + 1)),
        );
      if (boundary === "liquid_mismatch") altered.projectedGeneralCredits++;
      expect(
        runnerFundingPaymentWindowQuote(altered, setups),
        boundary,
      ).toBeUndefined();
    }
    expect(route(10, 14, 1).status).toBe("uncovered");
    expect(route(0, 3, 1).status).toBe("uncovered");
    expect(route(10, 16, 3).status).toBe("uncovered");
    expect(route(10, 14, 3, "phase_reserve").status).toBe("uncovered");
  });
});
