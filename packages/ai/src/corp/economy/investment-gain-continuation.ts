import {
  isChoiceSourceOf,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
  PlanSchedulerResult,
} from "../../plans/plan-scheduler";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { BoundCurrentStepProjection } from "../../plans/turn-projection";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import {
  currentCreditDiversionAllocation,
  type CorpCreditDiversionAllocation,
} from "./credit-diversion-investment";
import type { EconomyState } from "./economy-types";

export type CorpInvestmentGainContinuation = CorpCreditDiversionAllocation & {
  rootPlanInstanceId: string;
  executorInstanceId: string;
  stepId: string;
  routeKey: string;
  choice?: {
    actionId: string;
    choiceId: string;
    version: number;
    fingerprint: string;
    optionId: string;
  };
};
function strictAllocation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  allocation: CorpCreditDiversionAllocation,
) {
  return (
    JSON.stringify(
      currentCreditDiversionAllocation(
        input,
        candidate,
        allocation.sourceInstanceId,
      ),
    ) === JSON.stringify(allocation)
  );
}
/** The gain action opens a real mandatory allocation window, with no free pool gain. */
export function boundInvestmentHeadProjection(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  allocation: CorpCreditDiversionAllocation,
): BoundCurrentStepProjection {
  if (!strictAllocation(input, candidate, allocation))
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [candidate.actionType],
      unresolvedActionIds: [candidate.actionId],
      owner: "plan_module",
      removalCondition:
        "Rebind the exact current ordinary credit and active typed Investment source before projecting its mandatory allocation window.",
    });
  return {
    liquidCreditCost: 0,
    corpStandardCreditGain: 0,
    boundaryKind: "engine_continuation",
    immediateOutcomeCodes: [
      "corp_investment_allocation_requires_current_choice",
    ],
  };
}
export function bindSelectedCorpInvestmentGain(
  input: AiDecisionInput,
  result: PlanSchedulerResult,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  if (input.side !== "corp" || result.lane !== "plan") return false;
  const executor = result.portfolio.instances.find(
    (p) =>
      p.instanceId === result.portfolio.executorInstanceId &&
      p.moduleId === "corp.economy",
  );
  const state = executor?.moduleState as EconomyState | undefined;
  const allocation =
    state?.kind === "economy" && state.signal.kind === "develop_campaign"
      ? state.signal.investmentAllocation
      : undefined;
  if (!allocation) return false;
  const lease = result.portfolio.turnPlanExecutionLease;
  const candidate = candidates.find(
    (c) => c.actionId === lease?.currentBinding.actionId,
  );
  if (
    !executor ||
    !state ||
    !lease ||
    !candidate ||
    lease.stateIdentity.stateVersion !== input.playerView.stateVersion ||
    !strictAllocation(input, candidate, allocation) ||
    !result.portfolio.rootForegroundInstanceId
  )
    throw new Error("corp_investment_gain_current_execution_lease_missing");
  state.investmentGainContinuation = {
    ...allocation,
    rootPlanInstanceId: result.portfolio.rootForegroundInstanceId,
    executorInstanceId: executor.instanceId,
    stepId: result.route.step.stepId,
    routeKey: lease.routeKey,
  };
  return true;
}
function resident(portfolio?: ResidentPlanPortfolio) {
  const executor = portfolio?.instances.find(
    (p) =>
      p.instanceId === portfolio.executorInstanceId &&
      p.moduleId === "corp.economy" &&
      p.executionState === "executor",
  );
  const state = executor?.moduleState as EconomyState | undefined;
  return state?.kind === "economy"
    ? state.investmentGainContinuation
    : undefined;
}
function fingerprint(input: AiDecisionInput) {
  return JSON.stringify(
    input.playerView.pendingChoice?.options.map((o) => [
      o.id,
      o.value,
      o.selectable !== false,
      o.metadata?.amount,
    ]),
  );
}
export function resolveCorpInvestmentGainWindow(
  context: PlanSchedulerContext,
  previous?: ResidentPlanPortfolio,
): EngineWindowResolution | undefined {
  const input = context.input,
    choice = input.playerView.pendingChoice,
    binding = resident(previous);
  if (
    input.side !== "corp" ||
    choice?.resolutionKind !== "corp_credit_gain_allocation" ||
    !binding
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const fail = (): never => {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: action ? [action.actionId] : [],
      owner: "continuation",
      removalCondition:
        "Revalidate the selected investment-only head, active exact bank, contiguous credit receipt and exact current allocation option; do not redirect a promised liquidity route.",
    });
  };
  if (
    !action ||
    !previous ||
    !isChoiceSourceOf(choice.source, "investment_firm.credit_gain") ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    binding.rootPlanInstanceId !== previous.rootForegroundInstanceId ||
    binding.executorInstanceId !== previous.executorInstanceId ||
    binding.actionId !==
      previous.turnPlanExecutionLease?.currentBinding.actionId ||
    binding.routeKey !== previous.turnPlanExecutionLease?.routeKey ||
    binding.version !== previous.stateVersion ||
    input.playerView.stateVersion !== binding.version + 1 ||
    input.playerView.own.credits !== binding.creditsBefore ||
    !binding.stepId
  )
    return fail();
  const events = input.playerView.publicEvents.filter(
    (e) => e.stateVersionAfter > binding.version,
  );
  const event = events[0],
    opened = event?.publicPayload.creditGainReplacement?.opened;
  const card = input.playerView.servers
    .find((s) => s.id === binding.serverId)
    ?.root.find((c) => c.instanceId === binding.sourceInstanceId);
  const matching = choice.options.filter(
    (o) =>
      o.selectable !== false &&
      o.value === binding.sourceInstanceId &&
      o.metadata?.amount === binding.divertedCredits,
  );
  const liquid = choice.options.filter(
    (o) => o.selectable !== false && o.value === 0 && o.metadata?.amount === 0,
  );
  if (
    events.length !== 1 ||
    event?.type !== "gain_credit" ||
    event.stateVersionBefore !== binding.version ||
    event.stateVersionAfter !== input.playerView.stateVersion ||
    event.publicPayload.actor !== "corp" ||
    opened?.choiceId !== choice.choiceId ||
    opened.requestedCredits !== binding.divertedCredits ||
    opened.sourceCardInstanceId !== undefined ||
    opened.sourceDefinitionId !== undefined ||
    !card?.known ||
    !card.rezzed ||
    card.definitionId !== binding.sourceDefinitionId ||
    (card.counters?.recurring_credit ?? 0) !== binding.storedBefore ||
    matching.length !== 1 ||
    liquid.length !== 1 ||
    choice.options.some(
      (o) => o.metadata?.amount !== 0 && o.metadata?.amount !== 1,
    )
  )
    return fail();
  binding.choice = {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    version: input.playerView.stateVersion,
    fingerprint: fingerprint(input),
    optionId: matching[0]!.id,
  };
  return {
    actionId: action.actionId,
    reasonCode: "corp_economy_bound_investment_gain_continuation",
    origin: {
      rootPlanInstanceId: binding.rootPlanInstanceId,
      leafPlanInstanceId: binding.executorInstanceId,
      side: "corp",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}
export function selectedCorpInvestmentGainOption(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] | undefined {
  const binding = resident(portfolio);
  if (!binding) return;
  const selected = binding.choice;
  if (
    !selected ||
    selected.actionId !== action.actionId ||
    exactCurrentChoiceAction(input, input.playerView.pendingChoice) !==
      action ||
    selected.choiceId !== input.playerView.pendingChoice?.choiceId ||
    selected.version !== input.playerView.stateVersion ||
    selected.fingerprint !== fingerprint(input)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the exact option already bound by the selected investment continuation.",
    );
  return [selected.optionId];
}
