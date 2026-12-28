import { readFileSync } from "node:fs";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import {
  requireValidatedPlanAssessment,
  RUNNER_PLAN_PRIORITY_POLICY,
} from "../../plans/plan-assessment";
import { instantiatePlanProposal } from "../../plans/plan-instance";
import type { PlanInstance } from "../../plans/plan-kernel-types";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";
import { runnerEvaluationValues } from "../../plans/runner-turn-planner-values";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { createRunnerEconomyModule } from "./economy-plan-module";
import { runnerMaintenanceIncomeRepairSignals } from "./maintenance-income-repair";
import { runnerInstalledCardLiquidationChoiceSignal } from "./installed-card-liquidation";

function candidates(input: AiDecisionInputWithDeckCapabilities) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
function frame(repair = false) {
  const runnerDeck = {
    ...ORIGINALSET_DEFAULT_DECKS.runner,
    cards: [
      { id: 651, quantity: 1 },
      { id: 595, quantity: 10 },
    ],
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "economy-audit",
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(9)
    .withRunnerClicks(4)
    .withRunnerGripSize(3);
  if (repair) {
    builder.withRunnerResourceInstalled(651);
    state.cardInstances[state.runner.rig.resources[0]!]!.maintenance = true;
  }
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "economy-audit",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  return { state, input, actionCandidates: candidates(input) };
}
function materialization(context: PlanSchedulerContext, parentValue?: number) {
  const module = createRunnerEconomyModule();
  const instance = instantiatePlanProposal(
    module.discover(context)[0]!,
    context.input.playerView.stateVersion,
  );
  const instances: PlanInstance[] = [instance];
  if (parentValue !== undefined) {
    const parent = structuredClone(instance);
    parent.instanceId = "controlled-material-parent";
    parent.moduleId = "runner.contest_remote";
    parent.blockers = [];
    parent.viability = "blocked";
    delete parent.parentInstanceId;
    delete parent.parentNeedId;
    parent.moduleState = {
      signal: {
        supportNeedId: "controlled-funding",
        marginalValue: parentValue,
      },
    };
    instances.unshift(parent);
  }
  const portfolio: ResidentPlanPortfolio = {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion: context.input.playerView.stateVersion,
    instances,
    completionHistory: [],
    transitions: [],
  };
  const assessment = requireValidatedPlanAssessment(
    module.assess(instance, context, portfolio),
    RUNNER_PLAN_PRIORITY_POLICY,
    context.input.playerView.stateVersion,
  );
  const materialized = module.materialize(instance, assessment, context);
  return { module, instance, portfolio, assessment, materialized };
}
function parentNeed(f: ReturnType<typeof frame>): RunnerFundingNeedSignal {
  const actionId = f.input.legalActions.find(
    (a) => a.type === "gain_credit",
  )!.actionId;
  return {
    kind: "parent_plan_support",
    needId: "controlled-funding",
    parentPlanInstanceId: "controlled-material-parent",
    driver: {
      kind: "contest",
      targetId: "r1",
      reasonCode: "controlled_admitted_parent",
    },
    targetCredits: 12,
    currentCreditsAtRevalidation: 9,
    gap: 3,
    priorityClass: "P4",
    revalidation: {
      stateVersion: f.state.stateVersion,
      status: "material_parent_open",
    },
    routeActionIds: [actionId],
    routeAssessment: {
      stateVersion: f.state.stateVersion,
      routeId: "controlled-route",
      status: "covered_guaranteed",
      reliability: "guaranteed",
      horizon: "same_turn",
      projectedGap: 0,
      totalClickCost: 3,
      firstStepActionId: actionId,
      evidenceCodes: ["controlled_current_funding"],
    },
    evidenceCode: "controlled_current_funding",
  };
}
function liquidation() {
  const input = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta576-smith-surplus-memory.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ).input as AiDecisionInputWithDeckCapabilities;
  const actionCandidates = candidates(input);
  const signal = runnerInstalledCardLiquidationChoiceSignal(
    input,
    actionCandidates,
  )!;
  expect(signal).toBeDefined();
  const context: PlanSchedulerContext = {
    input,
    actionCandidates,
    turnKey: "runner:economy-audit",
    domain: { fundingNeeds: [], installedCardLiquidationChoices: [signal] },
  };
  return { input, signal, context };
}

describe("Economy audit regressions", () => {
  it("adds only the exact funding progress to the parent value", () => {
    const f = frame();
    const need = parentNeed(f);
    const context: PlanSchedulerContext = {
      input: f.input,
      actionCandidates: f.actionCandidates,
      turnKey: "runner:economy-audit",
      domain: { fundingNeeds: [need] },
    };
    const r = materialization(context, 1000);
    expect(r.assessment.readiness).toBe("executable_now");
    expect(r.materialized.candidates).toHaveLength(1);
    expect(
      r.assessment.withinClassValue + r.materialized.candidates[0]!.stepValue,
    ).toBe(1101);
  });
  it("counts restored income utility once and keeps future income out of the current pool", () => {
    const f = frame(true);
    const signals = runnerMaintenanceIncomeRepairSignals(
      f.input,
      f.actionCandidates,
    );
    const signal = signals.find((s) => s.status === "restore_income")!;
    expect(signal).toBeDefined();
    const r = materialization({
      input: f.input,
      actionCandidates: f.actionCandidates,
      turnKey: "runner:economy-audit",
      domain: { fundingNeeds: [], maintenanceIncomeRepairs: signals },
    });
    expect(r.materialized.candidates).toHaveLength(1);
    expect(
      r.assessment.withinClassValue + r.materialized.candidates[0]!.stepValue,
    ).toBe(signal.value);
    const action = f.input.legalActions.find(
      (a) => a.actionId === signal.actionId,
    )!;
    const after = applyNativeAuditAction(f.state, action);
    expect(after.runner.credits).toBe(
      action.maintenanceIncomeRepairQuote!.creditsAfterRepair,
    );
  });
  describe("installed-card liquidation", () => {
    let baseline: ReturnType<typeof liquidation>;
    beforeAll(() => {
      baseline = liquidation();
    });

    it("counts the bound liquidation utility once", () => {
      const f = baseline;
      const r = materialization(f.context);
      expect(r.materialized.candidates).toHaveLength(1);
      expect(
        runnerEvaluationValues(
          "runner.economy",
          r.assessment.withinClassValue +
            r.materialized.candidates[0]!.stepValue,
          0,
        ).economy,
      ).toBe(f.signal.value);
    });
    it.each(["version", "option", "source", "target", "quote"])(
      "does not materialize a liquidation with a drifted %s binding",
      (fault) => {
        const signal = structuredClone(baseline.signal);
        if (fault === "version") signal.sourceStateVersion--;
        if (fault === "option") signal.selectedOptionId = "not-offered";
        if (fault === "source")
          signal.sourceResourceInstanceId = "different-source";
        if (fault === "target")
          signal.selectedCardInstanceId = "different-target";
        if (fault === "quote")
          signal.quote = {
            ...signal.quote,
            netLiquidationValue: signal.quote.netLiquidationValue + 1,
          };
        const r = materialization({
          ...baseline.context,
          domain: {
            fundingNeeds: [],
            installedCardLiquidationChoices: [signal],
          },
        });
        expect(r.assessment.readiness).toBe("blocked");
        expect(r.materialized.candidates).toHaveLength(0);
      },
    );
    it.each(["disabled option", "withdrawn action"])(
      "revalidates before materialization after a previously executable plan loses its binding (%s)",
      (fault) => {
        const { context, signal } = baseline;
        const r = materialization(context);
        expect(r.assessment.readiness).toBe("executable_now");
        expect(
          r.materialized.candidates.map((c) => c.candidate.actionId),
        ).toEqual([signal.actionId]);
        const input = structuredClone(context.input);
        if (fault === "disabled option") {
          input.playerView.pendingChoice!.options.find(
            (o) => o.id === signal.selectedOptionId,
          )!.selectable = false;
        } else {
          input.legalActions = input.legalActions.filter(
            (a) => a.actionId !== signal.actionId,
          );
          input.playerView.legalActions = input.legalActions;
        }
        const changed = { ...context, input };
        expect(
          r.module.materialize(r.instance, r.assessment, changed).candidates,
        ).toHaveLength(0);
        expect(
          r.module.assess(r.instance, changed, r.portfolio).readiness,
        ).toBe("blocked");
      },
    );
  });
  it("does not calculate the damage history when no repair is offered", () => {
    const f = frame();
    expect(
      f.input.legalActions.some((a) => a.maintenanceIncomeRepairQuote),
    ).toBe(false);
    Object.defineProperty(f.input, "eventTail", {
      get() {
        throw Error("unnecessary damage history scan");
      },
    });
    expect(
      runnerMaintenanceIncomeRepairSignals(f.input, f.actionCandidates),
    ).toEqual([]);
  });
  it("retains the incremental P6 liquidity comparison", () => {
    const f = frame();
    const actionId = f.input.legalActions.find(
      (a) => a.type === "gain_credit",
    )!.actionId;
    const need: RunnerFundingNeedSignal = {
      kind: "develop_liquidity",
      needId: "economy-liquidity-development:runner:economy-audit",
      actionIds: [actionId],
      currentCreditsAtRevalidation: 9,
      targetCredits: 13,
      gap: 4,
      priorityClass: "P6",
      cadence: { kind: "remaining_turn_capacity", maximumConversions: 4 },
      completion: { kind: "target_credits_or_no_clicks" },
      revalidation: {
        stateVersion: f.state.stateVersion,
        status: "turn_liquidity_open",
      },
      evidenceCode: "controlled_current_liquidity",
    };
    const r = materialization({
      input: f.input,
      actionCandidates: f.actionCandidates,
      turnKey: "runner:economy-audit",
      domain: { fundingNeeds: [need] },
    });
    expect(r.materialized.candidates).toHaveLength(1);
    expect(
      r.assessment.withinClassValue + r.materialized.candidates[0]!.stepValue,
    ).toBe(-9898);
  });
});
