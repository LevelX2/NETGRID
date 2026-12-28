import { uniqueBy } from "../../runtime/collection";
import type { AiPublicEvent, AiDecisionInput } from "@netgrid/shared";
import {
  runnerHasUnresolvedIceRoute,
  runnerSourceSupportsBreaker,
  runnerUnfundedStealthConsumers,
} from "../../runtime/runner-breaker-supply";
import { mergedPublicHistory } from "../../public-event-history";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/hand-development-evaluation";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../run-analysis/runner-run-target-types";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { rolesHaveBreakerRole } from "../../runtime/breaker-role-match";
import { nonNegativeActionCreditCost as legalActionCreditCost } from "../../runtime/action-cost";
import {
  runnerNoRunRecurringEconomyProfile,
  runnerRestrictedRunCreditProfile,
  runnerRestrictedRunCreditRegenerationAmount,
} from "../../runtime/runner-canonical-card-facts";
import {
  assessRunnerRecurringEconomyRunHorizon,
  assessRunnerRestrictedRunEconomyInvestment,
} from "./recurring-economy-investment";
import type {
  RunnerPreparedRunOpportunity,
  RunnerRecurringEconomySignal,
} from "./recurring-economy-types";

export function runnerRecurringEconomySignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  runTargets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  strategicIntent: RunnerStrategicIntentProfile,
  hasExactRunUrgency: (target: RunnerRunTargetEvaluation) => boolean,
  preparedRunOpportunities: readonly RunnerPreparedRunOpportunity[],
): RunnerRecurringEconomySignal[] {
  const actions = currentLegalActionsById(input);
  for (const route of preparedRunOpportunities) {
    if (!route.ready) continue;
    const action =
      route.actionId === undefined ? undefined : actions.get(route.actionId);
    if (
      input.side !== "runner" ||
      !action ||
      action.type !== "trigger_ability" ||
      (action.payload?.abilityId !== "pay_to_remove_run_lock" &&
        action.payload?.v1920RunnerRunLockAbility !==
          "pay_to_remove_run_lock") ||
      !route.serverId ||
      !route.parentPlanInstanceId ||
      !Number.isFinite(route.value) ||
      route.value <= 0 ||
      route.fundingGap !== 0
    ) {
      throw new PlanResolutionFailure("stale_or_future_action_reference", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((a) => a.type),
        unresolvedActionIds: route.actionId ? [route.actionId] : [],
        owner: "plan_module",
        planInstanceId: route.parentPlanInstanceId,
        removalCondition:
          "A ready recurring-economy run opportunity requires its current native release action and funded Run-parent binding.",
      });
    }
  }
  const installedSources = (input.playerView.own.rig ?? []).filter((card) =>
    hasNoRunRecurringEconomyCommitment(card.definitionId),
  );
  const history = installedSources.length > 0 ? mergedPublicHistory(input) : [];
  const installedSignals =
    installedSources.flatMap<RunnerRecurringEconomySignal>((card) => {
      const definitionId = card.definitionId;
      if (!definitionId) return [];
      const profile = runnerNoRunRecurringEconomyProfile(definitionId);
      if (!profile) return [];
      const installedThisTurn = runnerRecurringEconomyInstalledInCurrentTurn(
        input,
        definitionId,
        history,
      );
      const realization = recurringEconomyRealization(
        input,
        card.instanceId,
        definitionId,
        history,
      );
      const runDecision = runnerRecurringEconomyRunDecision(
        input,
        runTargets,
        profile.installCost,
        profile.turnStartCredits,
        realization.value,
        installedThisTurn || realization.payoutCount === 0,
        preparedRunOpportunities,
      );
      // The investment owns only the decision to defer a run. It must not
      // become a second authority for otherwise independent development or
      // economy actions during the waiting turn.
      const holdActionIds: string[] = [];
      const futureValueAtRisk = profile.turnStartCredits;
      return [
        {
          commitmentId: card.instanceId,
          definitionId,
          commitmentActive: true,
          phase: "hold" as const,
          actionIds: holdActionIds,
          priorityClass:
            runDecision.decision === "wait" ? ("P3" as const) : ("P4" as const),
          value: futureValueAtRisk * 350,
          investmentHorizon: {
            installCost: profile.installCost,
            earliestPayout: profile.earliestPayout,
            projectedHoldTurns: runDecision.decision === "wait" ? 1 : 0,
            invalidatingActionType: profile.invalidatingActionType,
            realizedPayoutCount: realization.payoutCount,
            realizedValue: realization.value,
            futureValueAtRisk,
            bestVisibleRunPayoff: runDecision.bestVisibleRunPayoff,
            decision: runDecision.decision,
          },
          evidenceCodes: [
            `runner_recurring_economy_investment_decision:${runDecision.decision}`,
            `runner_recurring_economy_install_cost:${profile.installCost}`,
            `runner_recurring_economy_earliest_payout:${profile.earliestPayout}`,
            `runner_recurring_economy_projected_hold_turns:${runDecision.decision === "wait" ? 1 : 0}`,
            `runner_recurring_economy_invalidating_action:${profile.invalidatingActionType}`,
            `runner_recurring_economy_realized_payout_count:${realization.payoutCount}`,
            `runner_recurring_economy_realized_value:${realization.value}`,
            `runner_recurring_economy_future_value_at_risk:${futureValueAtRisk}`,
            `runner_recurring_economy_best_visible_run_payoff:${runDecision.bestVisibleRunPayoff}`,
            ...runDecision.evidenceCodes,
            "runner_recurring_economy_hold_defers_runs_only",
          ],
        },
      ];
    });
  const installations = candidates.filter(
    (candidate) => candidate.semanticActionType === "install.card",
  );
  const horizons = new Map<
    number,
    ReturnType<typeof runnerRecurringEconomyRunDecision>
  >();
  const installSignals = installations.flatMap<RunnerRecurringEconomySignal>(
    (candidate) => {
      if (!candidate.sourceCardInstanceId || !candidate.sourceDefinitionId)
        return [];
      const profile = runnerNoRunRecurringEconomyProfile(
        candidate.sourceDefinitionId,
      );
      if (!profile) return [];
      const action = actions.get(candidate.actionId);
      if (
        !action ||
        action.type !== "install_card" ||
        action.source !== candidate.sourceCardInstanceId
      )
        return [];
      // An unplayed copy has no realized income. Reuse its horizon only
      // for identical economics in this decision.
      const runDecision =
        horizons.get(candidate.sourceDefinitionId) ??
        runnerRecurringEconomyRunDecision(
          input,
          runTargets,
          profile.installCost,
          profile.turnStartCredits,
          0,
          true,
          preparedRunOpportunities,
        );
      horizons.set(candidate.sourceDefinitionId, runDecision);
      const productiveSetupAlternative = input.legalActions.some(
        (action) =>
          action.actionId !== candidate.actionId &&
          action.type !== "start_run" &&
          action.type !== "end_turn",
      );
      const investmentCost = legalActionCreditCost(action);
      const firstPayoutJustifiesInvestment =
        profile.turnStartCredits > investmentCost;
      const rebuildWindow =
        economy.buildEconomyBeforePressure ||
        economy.recommendation === "build_economy" ||
        runDecision.bestVisibleRunPayoff <= 0;
      const setupWindow =
        input.playerView.own.clicks >= 1 &&
        firstPayoutJustifiesInvestment &&
        runDecision.decision === "wait" &&
        (productiveSetupAlternative || rebuildWindow);
      return [
        {
          commitmentId: candidate.sourceCardInstanceId,
          definitionId: candidate.sourceDefinitionId,
          commitmentActive: false,
          phase: setupWindow ? ("install" as const) : ("hold" as const),
          actionIds: setupWindow ? [candidate.actionId] : [],
          priorityClass: setupWindow ? ("P4" as const) : ("P5" as const),
          value: setupWindow ? profile.turnStartCredits * 150 : 0,
          investmentHorizon: {
            installCost: investmentCost,
            earliestPayout: profile.earliestPayout,
            projectedHoldTurns: setupWindow ? 1 : 0,
            invalidatingActionType: profile.invalidatingActionType,
            realizedPayoutCount: 0,
            realizedValue: 0,
            futureValueAtRisk: profile.turnStartCredits,
            bestVisibleRunPayoff: runDecision.bestVisibleRunPayoff,
            decision: setupWindow ? "install" : runDecision.decision,
          },
          evidenceCodes: [
            setupWindow
              ? "runner_recurring_economy_install_ready"
              : "runner_recurring_economy_install_deferred_no_setup_window",
            `runner_recurring_economy_investment_decision:${setupWindow ? "install" : runDecision.decision}`,
            `runner_recurring_economy_install_cost:${investmentCost}`,
            `runner_recurring_economy_earliest_payout:${profile.earliestPayout}`,
            `runner_recurring_economy_projected_hold_turns:${setupWindow ? 1 : 0}`,
            `runner_recurring_economy_invalidating_action:${profile.invalidatingActionType}`,
            `runner_recurring_economy_future_value_at_risk:${profile.turnStartCredits}`,
            `runner_recurring_economy_best_visible_run_payoff:${runDecision.bestVisibleRunPayoff}`,
            ...runDecision.evidenceCodes,
          ],
        },
      ];
    },
  );
  const recurringBreakerEngineActive =
    strategicIntent.engineLineIds?.includes(
      "runner.engine.compatible_recurring_economy",
    ) === true;
  const recurringBreakerProviderIds = new Set(
    (strategicIntent.engineProviders ?? [])
      .filter((provider) =>
        provider.capabilities.includes("runner.economy.recurring_breaker"),
      )
      .map((provider) => provider.cardId),
  );
  const unfunded = runnerHasUnresolvedIceRoute(input, runTargets)
    ? runnerUnfundedStealthConsumers(input)
    : [];
  const restrictedRunCreditInstallSignals =
    installations.flatMap<RunnerRecurringEconomySignal>((candidate) => {
      if (
        !candidate.sourceCardInstanceId ||
        !candidate.sourceDefinitionId ||
        hasNoRunRecurringEconomyCommitment(candidate.sourceDefinitionId)
      ) {
        return [];
      }
      const profile = runnerRestrictedRunCreditProfile(
        candidate.sourceDefinitionId,
      );
      const opensRequiredPayment = unfunded.some((c) =>
        runnerSourceSupportsBreaker(candidate.sourceDefinitionId, c),
      );
      if (
        !profile ||
        (!opensRequiredPayment &&
          (!recurringBreakerEngineActive ||
            !recurringBreakerProviderIds.has(candidate.sourceDefinitionId)))
      ) {
        return [];
      }
      const action = actions.get(candidate.actionId);
      const handEvaluation = handDevelopment.find(
        (evaluation) =>
          evaluation.definitionId === candidate.sourceDefinitionId &&
          evaluation.cardInstanceId === candidate.sourceCardInstanceId &&
          evaluation.legalActionId === candidate.actionId,
      );
      if (
        !action ||
        action.type !== "install_card" ||
        action.source !== candidate.sourceCardInstanceId ||
        !handEvaluation ||
        handEvaluation.installPreparation?.kind === "run_access" ||
        (opensRequiredPayment && handEvaluation.fundingNeed)
      )
        return [];
      // A current memory requirement belongs to rig development; the
      // independent recurring return must not replace that install route.
      if (
        handEvaluation.developmentRole === "memory_support" &&
        (handEvaluation.currentNeed === "acute" ||
          handEvaluation.currentNeed === "useful_now")
      )
        return [];
      const installedCompatibleBreakerCount =
        runnerInstalledCompatibleRestrictedCreditBreakerCount(
          input,
          candidate.sourceDefinitionId,
          unfunded,
        );
      const urgentRunAvailable = runTargets.some(
        (evaluation) =>
          evaluation.pathPassability === "reachable" &&
          hasExactRunUrgency(evaluation),
      );
      const productiveCentralRunAvailable = runTargets.some(
        (evaluation) =>
          evaluation.pathPassability === "reachable" &&
          evaluation.recommendation === "run_now" &&
          evaluation.score >= 180 &&
          evaluation.targetKind !== "remote",
      );
      const investment = assessRunnerRestrictedRunEconomyInvestment({
        engineLineActive: recurringBreakerEngineActive,
        providerMatches: recurringBreakerProviderIds.has(
          candidate.sourceDefinitionId,
        ),
        installedCompatibleBreakerCount,
        opensRequiredPayment,
        initialCredits:
          profile.kind === "accumulating" ? profile.initialCredits : 0,
        installCost: legalActionCreditCost(action),
        recurringCredits: runnerRestrictedRunCreditRegenerationAmount(profile),
        clicksRemaining: input.playerView.own.clicks,
        runnerDeckCount: input.playerView.own.stackOrRdCount,
        urgentRunAvailable,
        productiveCentralRunAvailable,
      });
      const handRouteReady =
        handEvaluation.availability === "legal_now" &&
        (handEvaluation.deferReason === "none" ||
          handEvaluation.deferReason === "no_current_need") &&
        handEvaluation.persistentInstallEvaluation?.duplicateRole !==
          "redundant_duplicate";
      const installReady = investment.decision === "install" && handRouteReady;
      return [
        {
          commitmentId: candidate.sourceCardInstanceId,
          definitionId: candidate.sourceDefinitionId,
          commitmentActive: false,
          phase: installReady ? ("install" as const) : ("hold" as const),
          actionIds: installReady ? [candidate.actionId] : [],
          priorityClass: installReady
            ? investment.priorityClass
            : ("P5" as const),
          value: installReady ? investment.value : 0,
          investmentHorizon: {
            installCost: legalActionCreditCost(action),
            earliestPayout: "next_compatible_icebreaker_use" as const,
            projectedHoldTurns: 0,
            invalidatingActionType: "none" as const,
            realizedPayoutCount: 0,
            realizedValue: 0,
            futureValueAtRisk:
              runnerRestrictedRunCreditRegenerationAmount(profile),
            bestVisibleRunPayoff: Math.max(
              0,
              ...runTargets.map((evaluation) => evaluation.score),
            ),
            decision: installReady ? ("install" as const) : ("wait" as const),
          },
          evidenceCodes: [
            ...(handRouteReady
              ? []
              : ["runner_restricted_run_economy_hand_route_deferred"]),
            ...investment.evidenceCodes,
            `runner_restricted_run_economy_hand_route_ready:${handRouteReady}`,
            `runner_restricted_run_economy_uses:${profile.uses.join("|")}`,
          ],
        },
      ];
    });
  return uniqueBy(
    [
      ...installedSignals,
      ...installSignals,
      ...restrictedRunCreditInstallSignals,
    ],
    (signal) => signal.commitmentId,
  );
}

function runnerInstalledCompatibleRestrictedCreditBreakerCount(
  input: AiDecisionInput,
  sourceId: number,
  unfunded: ReturnType<typeof runnerUnfundedStealthConsumers>,
): number {
  return (input.playerView.own.rig ?? []).filter(
    (card) =>
      card.known &&
      runnerSourceSupportsBreaker(sourceId, card) &&
      (unfunded.includes(card) ||
        rolesHaveBreakerRole(rolesForDeckDoctrineCard(card.definitionId)) ||
        card.subtypes?.some((t) =>
          ["icebreaker", "fracter", "decoder", "killer", "worm"].includes(
            t.toLowerCase(),
          ),
        )),
  ).length;
}

function runnerRecurringEconomyRunDecision(
  input: AiDecisionInput,
  runTargets: readonly RunnerRunTargetEvaluation[],
  installCost: number,
  futureValueAtRisk: number,
  realizedValue: number,
  payoutStillUnrealized: boolean,
  preparedRunOpportunities: readonly RunnerPreparedRunOpportunity[],
): {
  decision: "wait" | "allow_run" | "preempt_for_urgent_run";
  bestVisibleRunPayoff: number;
  evidenceCodes: string[];
} {
  return assessRunnerRecurringEconomyRunHorizon({
    runTargets,
    preparedRunOpportunities,
    legalRunActionIds: new Set(
      input.legalActions
        .filter((action) => action.type === "start_run")
        .map((action) => action.actionId),
    ),
    runnerAgendaPoints: input.playerView.own.agendaPoints,
    opponentAgendaPoints: input.playerView.opponent.agendaPoints,
    agendaPointsToWin: input.playerView.agendaPointsToWin,
    installCost,
    futureValueAtRisk,
    realizedValue,
    payoutStillUnrealized,
  });
}

function hasNoRunRecurringEconomyCommitment(
  definitionId: number | undefined,
): boolean {
  return runnerNoRunRecurringEconomyProfile(definitionId) !== undefined;
}

function runnerRecurringEconomyInstalledInCurrentTurn(
  input: AiDecisionInput,
  definitionId: number,
  events: readonly AiPublicEvent[],
): boolean {
  const turnSerial = input.playerView.turnSerial;
  if (turnSerial === undefined) return false;
  return events.some(
    (event) =>
      event.turnSerial === turnSerial &&
      event.publicPayload?.actor === "runner" &&
      event.publicPayload.actionType === "install_card" &&
      event.publicPayload.cardDefinitionId === definitionId,
  );
}

function recurringEconomyRealization(
  input: AiDecisionInput,
  cardInstanceId: string,
  definitionId: number,
  events: readonly AiPublicEvent[],
): { payoutCount: number; value: number } {
  let payoutCount = 0;
  let value = 0;
  for (const event of events) {
    const effects = event.publicPayload?.resolvedEffects;
    if (!Array.isArray(effects)) continue;
    for (const effect of effects) {
      if (typeof effect !== "object" || effect === null) continue;
      const resolved = effect as Record<string, unknown>;
      if (
        resolved.sourceCardInstanceId === cardInstanceId &&
        resolved.sourceDefinitionId === definitionId &&
        resolved.kind === "gain_credits" &&
        resolved.side === "runner" &&
        resolved.reason === "start_of_turn" &&
        typeof resolved.amount === "number" &&
        Number.isSafeInteger(resolved.amount) &&
        resolved.amount > 0
      ) {
        payoutCount += 1;
        value += resolved.amount;
      }
    }
  }
  return { payoutCount, value };
}
