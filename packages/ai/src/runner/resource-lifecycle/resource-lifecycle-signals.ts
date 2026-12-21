import { storedAccessTrashSignal } from "./stored-access-trash";
import { distinctFortProgrammeSignal } from "./distinct-fort-programme";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import { publicRootDiscardSignal } from "./public-root-discard";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { runnerVoluntarySelfTrashLifecycleProfile } from "../../runtime/runner-canonical-card-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import {
  resourceLifecycleTraceSources,
  type ResourceLifecycleTraceSources,
} from "./resource-lifecycle-trace-facts";
import type {
  RunnerResourceLifecycleSignal,
  ResourceLifecycleFundingSearch,
} from "./resource-lifecycle-types";

export function runnerResourceLifecycleSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  findFundingRoute: ResourceLifecycleFundingSearch,
  runTargets:readonly RunnerRunTargetEvaluation[] = [],
): RunnerResourceLifecycleSignal[] {
  if (input.side !== "runner") return [];
  const actionsById = new Map(input.legalActions.map((a) => [a.actionId, a]));
  const sourcesById = new Map(
    (input.playerView.own.rig ?? []).map((c) => [c.instanceId, c]),
  );
  const profiles = new Map<
    number,
    ReturnType<typeof runnerVoluntarySelfTrashLifecycleProfile>
  >();
  let traceSources: ResourceLifecycleTraceSources | undefined;
  const leavePlayPaymentActions = candidates.filter((candidate) =>
    runnerCandidateIsLeavePlayPaymentLifecycleAction(
      input,
      candidate,
      actionsById,
    ),
  );
  const voluntarySelfTrashSignals = candidates.flatMap((candidate) => {
    const sourceCardInstanceId = candidate.sourceCardInstanceId;
    const definitionId = candidate.sourceDefinitionId;
    if (
      candidate.sourceKind !== "card" ||
      candidate.actorSide !== "runner" ||
      !sourceCardInstanceId ||
      definitionId === undefined
    )
      return [];
    if (!profiles.has(definitionId))
      profiles.set(
        definitionId,
        runnerVoluntarySelfTrashLifecycleProfile(definitionId),
      );
    const profile = profiles.get(definitionId);
    if (!profile) return [];
    const action = actionsById.get(candidate.actionId);
    const visibleSource = sourcesById.get(sourceCardInstanceId);
    if (
      !visibleSource?.known ||
      visibleSource.definitionId !== definitionId ||
      !actionMatchesCurrentDecision(input, action) ||
      action.type !== "activated_card_ability" ||
      action.source !== sourceCardInstanceId ||
      action.payload?.cardId !== sourceCardInstanceId ||
      action.payload?.cardImplementationCapabilityBindingKind !==
        "card_spec_capability_key" ||
      action.payload?.cardImplementationAbilityKey !== profile.capabilityKey ||
      action.payload?.cardImplementationTrashesSource !== true ||
      action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) !==
        profile.actionCost ||
      action.costs.some((cost) => (cost.credits ?? 0) !== 0)
    ) {
      return [];
    }
    const sources = profile.exposesRunnerToAutomaticTraceSuccess
      ? (traceSources ??= resourceLifecycleTraceSources(input))
      : { runSourceIds: [], corpTurnSourceIds: [] };
    const visibleTraceSources = [
      ...sources.runSourceIds,
      ...sources.corpTurnSourceIds,
    ];
    const visibleTraceHazard = visibleTraceSources.length > 0;
    // Run-bound risks still need a remaining run. A public Corp-main
    // capability can act next turn independently of any Runner run.
    const followRunAvailable =
      sources.runSourceIds.length > 0 &&
      input.legalActions.some(
        (entry) =>
          actionMatchesCurrentDecision(input, entry) &&
          entry.type === "start_run" &&
          input.playerView.own.clicks >=
            profile.actionCost +
              entry.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) &&
          input.playerView.own.credits >=
            profile.leavePlayCreditLoss +
              profile.turnStartCreditGain +
              entry.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      );
    const corpTurnRiskRemovable =
      sources.corpTurnSourceIds.length > 0 &&
      input.playerView.own.clicks >= profile.actionCost &&
      input.playerView.own.credits >=
        profile.leavePlayCreditLoss + profile.turnStartCreditGain;
    const removeLiability = followRunAvailable || corpTurnRiskRemovable;
    const evidenceCode = !visibleTraceHazard
      ? "runner_resource_self_trash_deferred_without_visible_hazard"
      : removeLiability
        ? "runner_resource_remove_visible_trace_liability"
        : "runner_resource_trace_liability_removal_deferred_without_follow_capacity";
    return [
      {
        lifecycleId: `voluntary-self-trash:${definitionId}:${sourceCardInstanceId}`,
        sourceCardInstanceId,
        definitionId,
        phase: removeLiability ? ("leave_play" as const) : ("retain" as const),
        actionIds: removeLiability ? [candidate.actionId] : [],
        ...(!removeLiability
          ? { rejectedActionIds: [candidate.actionId] }
          : {}),
        priorityClass: "P5" as const,
        value: removeLiability ? 1 : 0,
        evidenceCodes: [
          evidenceCode,
          `runner_resource_start_turn_credit_gain:${profile.turnStartCreditGain}`,
          `runner_resource_leave_play_credit_loss:${profile.leavePlayCreditLoss}`,
          `runner_resource_self_trash_action_cost:${profile.actionCost}`,
          ...visibleTraceSources.map(
            (source) => `runner_resource_visible_trace_source:${source}`,
          ),
        ],
      },
    ];
  });
  const visibleRemainingRunnerTurnCeiling = input.playerView.opponent.deckCount;
  const actionsBySourceInstance = new Map<string, ActionSemanticCandidate[]>();
  for (const candidate of leavePlayPaymentActions) {
    const sourceCardInstanceId = candidate.sourceCardInstanceId;
    if (sourceCardInstanceId === undefined) continue;
    const actions = actionsBySourceInstance.get(sourceCardInstanceId) ?? [];
    actions.push(candidate);
    actionsBySourceInstance.set(sourceCardInstanceId, actions);
  }
  const leavePlayPaymentSignals = [...actionsBySourceInstance.entries()]
    .map(([sourceCardInstanceId, actions]) => {
      const definitionId = actions[0]?.sourceDefinitionId;
      if (
        definitionId === undefined ||
        actions.some(
          (candidate) => candidate.sourceDefinitionId !== definitionId,
        )
      ) {
        return undefined;
      }
      const lifecycleId = `${definitionId}:${sourceCardInstanceId}`;
      const quote = runnerLifecycleLeavePlayPaymentQuote(
        input,
        sourceCardInstanceId,
        actions,
        actionsById,
      );
      const leavePlayEconomicallyProductive =
        quote !== undefined && visibleRemainingRunnerTurnCeiling > quote.amount;
      const marginalValue = leavePlayEconomicallyProductive
        ? visibleRemainingRunnerTurnCeiling - quote.amount
        : 0;
      const capacitySpent = input.playerView.own.clicks === 0;
      const supportNeedId = `resource-lifecycle-support:${sourceCardInstanceId}`;
      const fundingGap =
        quote?.status === "unpayable"
          ? Math.max(0, quote.amount - input.playerView.own.credits)
          : 0;
      const fundingRoute =
        quote?.status === "unpayable" &&
        leavePlayEconomicallyProductive &&
        !capacitySpent &&
        fundingGap > 0
          ? findFundingRoute({
              demandId: supportNeedId,
              sourcePlanId: planInstanceIdForProposal({
                moduleId: "runner.resource_lifecycle",
                dedupeKey: lifecycleId,
              }),
              purpose: "foreground_plan",
              priority: "current_foreground_plan",
              hardness: "hard",
              deadline: "end_of_current_turn",
              targetCredits: quote.amount,
              remainingClicks: input.playerView.own.clicks,
              evidence: [
                `runner_resource_lifecycle_source:${sourceCardInstanceId}`,
                `runner_resource_lifecycle_exact_payment_amount:${quote.amount}`,
              ],
            })
          : undefined;
      const fullFundingRouteExists =
        fundingRoute?.routeAssessment.status === "covered_guaranteed" &&
        fundingRoute.routeAssessment.reliability === "guaranteed" &&
        fundingRoute.routeAssessment.horizon === "same_turn" &&
        fundingRoute.routeAssessment.projectedGap === 0 &&
        fundingRoute.routeActionIds.length > 0;
      const leavePlayNow =
        quote?.status === "payable" &&
        capacitySpent &&
        leavePlayEconomicallyProductive;
      const evidenceCode =
        quote === undefined
          ? "runner_resource_leave_payment_quote_unknown"
          : !leavePlayEconomicallyProductive
            ? `runner_resource_leave_cost_not_recovered_within_visible_horizon:${visibleRemainingRunnerTurnCeiling}`
            : quote.status === "payable"
              ? capacitySpent
                ? `runner_resource_leave_avoids_visible_long_horizon_liability:${visibleRemainingRunnerTurnCeiling}`
                : "runner_resource_leave_deferred_until_capacity_spent"
              : capacitySpent
                ? "runner_resource_leave_unpayable_without_action_capacity"
                : fullFundingRouteExists
                  ? "runner_resource_waiting_for_exact_funding_support"
                  : "runner_resource_exact_funding_route_unavailable";
      return {
        lifecycleId,
        sourceCardInstanceId,
        definitionId,
        phase: leavePlayNow ? "leave_play" : "retain",
        actionIds: leavePlayNow
          ? actions.map((candidate) => candidate.actionId)
          : [],
        ...(!leavePlayNow
          ? {
              rejectedActionIds: actions.map((candidate) => candidate.actionId),
            }
          : {}),
        ...(fullFundingRouteExists && fundingRoute && quote
          ? {
              supportNeedId,
              marginalValue,
              leavePlayPaymentAmount: quote.amount,
              fundingGap,
              fundingRouteActionIds: fundingRoute.routeActionIds,
              fundingRouteAssessment: fundingRoute.routeAssessment,
            }
          : {}),
        priorityClass: "P5",
        value: leavePlayNow || fullFundingRouteExists ? marginalValue : 0,
        evidenceCodes: [
          evidenceCode,
          ...(quote
            ? [
                `runner_resource_leave_play_payment_amount:${quote.amount}`,
                `runner_resource_leave_play_payment_status:${quote.status}`,
              ]
            : []),
        ],
      };
    })
    .filter(
      (signal): signal is RunnerResourceLifecycleSignal => signal !== undefined,
    );
  const publicRootDiscards = candidates.flatMap((candidate) => {
    const signal = publicRootDiscardSignal(
      input,
      candidate,
      actionsById.get(candidate.actionId),
    );
    return signal ? [signal] : [];
  });
  return uniqueBy(
    [
      ...leavePlayPaymentSignals,
      ...voluntarySelfTrashSignals,
      ...candidates.flatMap(candidate=>{
        const action=actionsById.get(candidate.actionId);
        const signal=distinctFortProgrammeSignal(input,candidate,action,runTargets)
          ?? storedAccessTrashSignal(input,candidate,action,runTargets);
        return signal?[signal]:[];
      }),
      ...publicRootDiscards,
    ],
    (signal) => signal.lifecycleId,
  );
}

function runnerCandidateIsLeavePlayPaymentLifecycleAction(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  actionsById: ReadonlyMap<string, LegalAction>,
): boolean {
  if (
    candidate.semanticActionType !== "turn_flow.end_turn" ||
    candidate.sourceKind !== "card" ||
    candidate.sourceCardInstanceId === undefined ||
    candidate.sourceDefinitionId === undefined
  ) {
    return false;
  }
  const action = actionsById.get(candidate.actionId);
  return (
    actionMatchesCurrentDecision(input, action) &&
    action.type === "end_turn" &&
    action.source === candidate.sourceCardInstanceId &&
    action.payload?.cardId === candidate.sourceCardInstanceId &&
    action.payload?.cardImplementationLifecycleAction === "end_of_runner_turn"
  );
}

/** The amount is a leave-play effect, not a price on ordinary end_turn. */
export function boundRunnerLeavePlayProjection(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
) {
  if (
    input.side !== "runner" ||
    candidate.actionType !== "end_turn" ||
    !candidate.sourceCardInstanceId
  )
    return undefined;
  const actions = new Map(input.legalActions.map((a) => [a.actionId, a]));
  if (!runnerCandidateIsLeavePlayPaymentLifecycleAction(input, candidate, actions))
    return undefined;
  const quote = runnerLifecycleLeavePlayPaymentQuote(
    input,
    candidate.sourceCardInstanceId,
    [candidate],
    actions,
  );
  if (quote?.status !== "payable") return undefined;
  return {
    liquidCreditCost: quote.amount,
    boundaryKind: "engine_continuation" as const,
    immediateOutcomeCodes: ["bound_runner_leave_play_payment"],
  };
}

function runnerLifecycleLeavePlayPaymentQuote(
  input: AiDecisionInput,
  sourceCardInstanceId: string,
  candidates: readonly ActionSemanticCandidate[],
  actionsById: ReadonlyMap<string, LegalAction>,
): { amount: number; status: "payable" | "unpayable" } | undefined {
  const quotes = candidates.map((candidate) => {
    const action = actionsById.get(candidate.actionId);
    const amount =
      action?.payload?.cardImplementationLifecycleLeavePlayPaymentAmount;
    const status =
      action?.payload?.cardImplementationLifecycleLeavePlayPaymentStatus;
    if (
      !action ||
      action.source !== sourceCardInstanceId ||
      action.payload?.cardId !== sourceCardInstanceId ||
      action.payload?.cardImplementationLifecycleAction !==
        "end_of_runner_turn" ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      (status !== "payable" && status !== "unpayable") ||
      (input.playerView.own.credits >= amount
        ? status !== "payable"
        : status !== "unpayable")
    ) {
      return undefined;
    }
    return { amount, status };
  });
  const [first] = quotes;
  if (
    !first ||
    quotes.some(
      (quote) =>
        !quote ||
        quote.amount !== first.amount ||
        quote.status !== first.status,
    )
  ) {
    return undefined;
  }
  return first;
}

function uniqueBy<T>(
  values: readonly T[],
  keyForValue: (value: T) => string,
): T[] {
  return [
    ...new Map(values.map((value) => [keyForValue(value), value])).values(),
  ];
}
