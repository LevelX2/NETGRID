import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildRunnerEconomyPosture } from "../../runner-run-target-evaluation";
import { instantiatePlanProposal } from "../../plans/plan-instance";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/runner-hand-development-types";
import {
  runnerCreditBankSignals,
  type RunnerCreditBankServices,
} from "./credit-bank-signals";
import { runnerCreditBankProspectivePlan } from "./credit-bank-prospective-planning";
import { createRunnerCreditBankModule } from "./credit-bank-plan-module";
import { runnerEvaluationValues } from "../../plans/runner-turn-planner-values";

const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [
    { id: 366, quantity: 1 },
    { id: 208, quantity: 1 },
    { id: 210, quantity: 1 },
    { id: 386, quantity: 1 },
    { id: 595, quantity: 8 },
  ],
};
const snapshot = {
  side: "runner" as const,
  deckSnapshotId: "bank-audit",
  cards: runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};

function frame(mode: "support" | "automatic" | "manual") {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "bank-audit",
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerClicks(3);
  if (mode === "support")
    builder
      .withRunnerResourceInstalled(210)
      .withRunnerCardInGrip(366)
      .withRunnerCredits(1);
  if (mode === "automatic")
    builder
      .withRunnerResourceInstalled(208)
      .withRunnerCredits(5)
      .withRunnerClicks(1);
  if (mode === "manual")
    builder
      .withRunnerResourceInstalled(366, { bit: 9 })
      .withRunnerCardInGrip(386)
      .withRunnerCredits(2);
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: snapshot,
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const economy = buildRunnerEconomyPosture({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
    actionCandidates: candidates,
  });
  if (mode === "automatic") economy.desiredCreditReserve = 12;
  const services: RunnerCreditBankServices = {
    turnLiquidityFundingNeeds: [],
    hasExactRunUrgency: () => false,
    requiredPostRunReserve: () => undefined,
    terminalVisibleHazardFundingGap: () => undefined,
    isDirectlyMandatoryRun: () => false,
    terminalKnownPathFundingGap: () => undefined,
    quoteRunAfterCashout: () => undefined,
    quoteRunAfterCashoutRoute: () => undefined,
    runFundingAfterCashout: () => undefined,
    developmentFundingRoute: () => ({ actionIds: [], evidenceCodes: [] }),
  };
  const signals = (hand: RunnerHandDevelopmentEvaluation[] = []) =>
    runnerCreditBankSignals(
      input,
      candidates,
      input.ownDeckCapabilities!,
      economy,
      [],
      hand,
      0,
      services,
    );
  return { state, input, candidates, economy, services, signals };
}

function development(
  f: ReturnType<typeof frame>,
  blocked = false,
): RunnerHandDevelopmentEvaluation {
  const card = f.input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 386,
  )!;
  return {
    schemaVersion: "runner-hand-development-evaluation-v4",
    cardInstanceId: card.instanceId,
    definitionId: 386,
    cardType: "resource",
    availability: "missing_credits",
    developmentRole: "economy_engine",
    strategicFit: blocked ? "blocked" : "strong",
    currentNeed: "useful_now",
    priority: 800,
    fundingNeed: {
      installOrPlayCost: 4,
      targetCredits: 4,
      missingCredits: 2,
      reason: "cannot_pay",
    },
    activationPrerequisites: [],
    deferReason: "missing_credits",
    evidence: ["duplicate_installed:false"],
  };
}

describe("Credit bank audit regressions", () => {
  it("uses the current Engine install offer with cost support instead of liquid-only printed affordability", () => {
    const f = frame("support");
    const install = f.input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        f.state.cardInstances[a.source]?.definitionId === 366,
    )!;
    expect(install).toBeDefined();
    expect(f.state.runner.credits).toBeLessThan(3);
    const before = hashGameState(f.state);
    const signal = f.signals().find((s) => s.bankId === install.source)!;
    expect(signal.phase).toBe("install");
    expect(signal.actionIds).toContain(install.actionId);
    expect(hashGameState(f.state)).toBe(before);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: install.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(result.ok).toBe(true);
  });

  it.each(["source", "version", "cost"])(
    "rejects a drifted %s native bank installation quote",
    (fault) => {
      const f = frame("support");
      const action = structuredClone(
        f.input.legalActions.find(
          (a) =>
            a.type === "install_card" &&
            f.state.cardInstances[a.source]?.definitionId === 366,
        )!,
      );
      const source = action.source;
      if (fault === "source") action.source = "different-source";
      if (fault === "version") action.expiresAtStateVersion--;
      if (fault === "cost") action.costs = [{ clicks: -1, credits: 3 }];
      expect(() =>
        runnerCreditBankProspectivePlan({
          sourceDefinitionId: 366,
          sourceCardInstanceId: source,
          currentCredits: 1,
          currentActions: 3,
          stateIdentity: f.input.planningStateIdentity!,
          installation: { kind: "current", action },
        }),
      ).toThrow(/invalid_player_view_card_projection/);
    },
  );

  it("does not charge an installed automatic bank for another installation", () => {
    const f = frame("automatic");
    const source = f.input.playerView.own.rig!.find(
      (c) => c.definitionId === 208,
    )!;
    const plan = runnerCreditBankProspectivePlan({
      sourceDefinitionId: 208,
      sourceCardInstanceId: source.instanceId,
      currentCredits: 0,
      currentActions: 1,
      stateIdentity: f.input.planningStateIdentity!,
      installation: { kind: "installed" },
    });
    expect(plan?.install).toMatchObject({
      creditCost: 0,
      actionCost: 0,
      remainingActions: 1,
    });
    expect(plan?.build.projection).toBe("feasible_in_projection");
  });

  it("counts the automatic bank marginal utility once and has no twelve-credit value target", () => {
    const f = frame("automatic");
    const signal = f.signals().find((s) => s.phase === "build")!;
    expect(signal).toBeDefined();
    const module = createRunnerCreditBankModule();
    const context: PlanSchedulerContext = {
      input: f.input,
      actionCandidates: f.candidates,
      turnKey: "runner:bank-audit",
      domain: { creditBanks: [signal] },
    };
    const instance = instantiatePlanProposal(
      module.discover(context)[0]!,
      f.state.stateVersion,
    );
    const portfolio: ResidentPlanPortfolio = {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: f.state.stateVersion,
      instances: [instance],
      completionHistory: [],
      transitions: [],
    };
    const assessment = module.assess(instance, context, portfolio);
    const materialized = module.materialize(
      instance,
      assessment as never,
      context,
    );
    expect(materialized.candidates).toHaveLength(1);
    const head = materialized.candidates[0]!.candidate;
    for (const change of [
      { source: "another-bank" },
      { expiresAtStateVersion: f.state.stateVersion - 1 },
    ]) {
      const altered = {
        ...context,
        input: {
          ...context.input,
          legalActions: context.input.legalActions.map((a) =>
            a.actionId === head.actionId ? { ...a, ...change } : a,
          ),
        },
      };
      expect(module.materialize(instance, assessment as never, altered).candidates).toEqual([]);
    }
    expect(
      runnerEvaluationValues(
        "runner.credit_bank",
        assessment.withinClassValue + materialized.candidates[0]!.stepValue,
        0,
      ).economy,
    ).toBe(signal.value);
  });

  it("does not scan historical cadence for a bank without a shared turn limit", () => {
    const f = frame("automatic");
    Object.defineProperty(f.input, "eventTail", {
      get() {
        throw Error("unexpected cadence history scan");
      },
    });
    expect(f.signals().some((s) => s.phase === "build")).toBe(true);
  });

  it("does not turn ordinary useful development funding into P2 survival", () => {
    const f = frame("manual");
    const cash = f.candidates.find(
      (c) => c.planOwnerBinding?.route === "cash_out",
    )!;
    f.services.developmentFundingRoute = () => ({
      actionIds: [cash.actionId],
      evidenceCodes: ["controlled_exact_development_route"],
    });
    const signal = f
      .signals([development(f)])
      .find((s) => s.bankId === cash.sourceCardInstanceId)!;
    expect(signal.phase).toBe("cash_out");
    expect(signal.priorityClass).toBe("P4");
  });

  it("does not use a diagnostic duplicate string to fund a blocked development target", () => {
    const f = frame("manual");
    const signal = f
      .signals([development(f, true)])
      .find((s) => s.bankId === f.state.runner.rig.resources[0])!;
    expect(signal.phase).not.toBe("cash_out");
  });
});
