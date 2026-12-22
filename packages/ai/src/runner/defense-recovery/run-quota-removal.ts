import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

function currentRunQuotaRemovalContext(input: AiDecisionInput) {
  const view = input.playerView;
  const quota = view.own.runnerRunQuota;
  if (
    input.side !== "runner" ||
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.run ||
    !quota
  )
    return undefined;
  const rule = planningCardByDefinitionId(quota.sourceDefinitionId)?.engine
    .corpUtility;
  return rule?.kind === "grant_runner_run_quota" ? { quota, rule } : undefined;
}

function boundRunQuotaRemoval(
  input: AiDecisionInput,
  action: LegalAction,
  context: NonNullable<ReturnType<typeof currentRunQuotaRemovalContext>>,
) {
  const { quota, rule } = context;
  const p = action.payload;
  if (
    action.type !== "trigger_ability" ||
    !actionMatchesCurrentDecision(input, action) ||
    p?.runnerAbility !== "remove_runner_run_quota" ||
    p.cardId !== action.source ||
    p.sourceDefinitionId !== quota.sourceDefinitionId ||
    p.runnerRunQuotaSourceDefinitionId !== quota.sourceDefinitionId ||
    p.runnerRunQuotaMarkers !== quota.markers ||
    p.runnerRunQuotaRuns !== quota.runsThisTurn ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== rule.removalClickCost ||
    action.costs[0]?.credits !== undefined
  )
    return undefined;
  return input.playerView.own.rig?.find(
    (c) =>
      c.known &&
      c.controller === "runner" &&
      c.type === "program" &&
      c.instanceId === action.source &&
      c.definitionId === p.runnerRunQuotaProgramDefinitionId,
  );
}

function hasOrdinaryBufferOrRun(input: AiDecisionInput): boolean {
  return input.legalActions.some(
    (action) =>
      (action.type === "draw_card" || action.type === "start_run") &&
      actionMatchesCurrentDecision(input, action),
  );
}

export function runnerRunQuotaRemovalValues(
  input: AiDecisionInput,
): Record<string, number> {
  const own = input.playerView.own;
  const context = currentRunQuotaRemovalContext(input);
  // Do not burn a program needlessly: bind the exact last-action
  // survival conversion only when no ordinary hand-buffer/run route is offered.
  if (
    own.clicks !== 1 ||
    own.gripOrHq.length !== 0 ||
    !context ||
    context.quota.markers - context.quota.runsThisTurn !== 1 ||
    hasOrdinaryBufferOrRun(input)
  )
    return {};
  return Object.fromEntries(
    input.legalActions.flatMap((action) => {
      const target = boundRunQuotaRemoval(input, action, context);
      if (!target) return [];
      const cost = target.installCost ?? 0;
      const counters = Object.values(target.counters ?? {}).reduce(
        (sum, count) => sum + Math.max(count, 0),
        0,
      );
      return [[action.actionId, 410 - Math.min(100, cost * 8 + counters * 12)]];
    }),
  );
}

/** A known nonlethal quota and a legal ordinary route do not warrant
 * sacrificing a program, regardless of the remaining action count. */
export function runnerCoveredRunQuotaRemovalActionIds(
  input: AiDecisionInput,
  handBufferCandidates: readonly ActionSemanticCandidate[] = [],
): string[] {
  const context = currentRunQuotaRemovalContext(input);
  const own = input.playerView.own;
  // These are current routes already assessed by Defense, not merely legal
  // draws. Require a fully payable, guaranteed hand gain that survives this
  // deadline before preferring it to an irreversible program sacrifice.
  const bufferCoversQuota =
    context &&
    handBufferCandidates.some((candidate) => {
      const action = input.legalActions.find(
        (a) => a.actionId === candidate.actionId,
      );
      const economy = candidate.economyProjection;
      const cost = candidate.costProfile;
      return (
        candidate.actorSide === "runner" &&
        candidate.stateVersion === input.playerView.stateVersion &&
        actionMatchesCurrentDecision(input, action) &&
        action.type === "draw_card" &&
        cost.costKnownStatus === "known" &&
        cost.additionalCosts.length === 0 &&
        typeof cost.clickCost === "number" &&
        Number.isSafeInteger(cost.clickCost) &&
        cost.clickCost >= 0 &&
        cost.clickCost <= own.clicks &&
        typeof cost.creditCost === "number" &&
        Number.isSafeInteger(cost.creditCost) &&
        cost.creditCost >= 0 &&
        cost.creditCost <= own.credits &&
        economy?.timing === "immediate" &&
        economy.reliability === "guaranteed" &&
        Number.isSafeInteger(economy.netHandDelta) &&
        economy.netHandDelta > 0 &&
        own.gripOrHq.length + economy.netHandDelta >= context.rule.damageAmount
      );
    });
  if (
    !context ||
    !(
      context.quota.runsThisTurn >= context.quota.markers ||
      own.gripOrHq.length >= context.rule.damageAmount ||
      bufferCoversQuota
    ) ||
    !hasOrdinaryBufferOrRun(input)
  )
    return [];
  return input.legalActions.flatMap((action) =>
    boundRunQuotaRemoval(input, action, context) ? [action.actionId] : [],
  );
}
