import {
  automaticRunIncomeFacts,
  selectedAutomaticRunIncome,
} from "./automatic-run-income-choice";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
  PlanSchedulerResult,
} from "../../plans/plan-scheduler";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { EconomyState } from "./economy-types";

export type CorpLiquidGainContinuation = {
  sourceActionId: string;
  sourceActionType: string;
  sourceCardInstanceId?: string;
  sourceDefinitionId?: number;
  selectedAtStateVersion: number;
  rootPlanInstanceId: string;
  executorInstanceId: string;
  stepId: string;
  routeKey: string;
  grossCredits: number;
  creditsAfterCosts: number;
  choice?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    optionsFingerprint: string;
    selectedOptionId: string;
  };
};

/** The selected liquidity route owns its gain allocation, including replacements.
 * Future bank income cannot replace credits promised to this route or its parent. */
export function bindSelectedCorpLiquidGain(
  input: AiDecisionInput,
  result: PlanSchedulerResult,
  candidates: readonly ActionSemanticCandidate[],
): void {
  if (input.side !== "corp" || result.lane !== "plan") return;
  const executor = result.portfolio.instances.find(
    (p) => p.instanceId === result.portfolio.executorInstanceId,
  );
  if (executor?.moduleId !== "corp.economy") return;
  const state = executor.moduleState as EconomyState;
  const lease = result.portfolio.turnPlanExecutionLease;
  const candidate = candidates.find(
    (c) => c.actionId === lease?.currentBinding.actionId,
  );
  const projection = candidate?.economyProjection;
  if (
    state.kind !== "economy" ||
    !candidate ||
    projection?.kind !== "immediate_liquid" ||
    projection.reliability !== "guaranteed" ||
    projection.grossLiquidCreditGain === undefined ||
    projection.grossLiquidCreditGain <= 0
  )
    return;
  if (
    !lease ||
    lease.stateIdentity.stateVersion !== input.playerView.stateVersion
  )
    throw Error("corp_liquid_gain_current_execution_lease_missing");
  if (
    typeof candidate.costProfile.creditCost !== "number" ||
    !Number.isSafeInteger(candidate.costProfile.creditCost) ||
    candidate.costProfile.creditCost < 0
  )
    throw Error("corp_liquid_gain_current_credit_cost_missing");
  state.liquidGainContinuation = {
    sourceActionId: candidate.actionId,
    sourceActionType: candidate.actionType,
    ...(candidate.sourceCardInstanceId
      ? { sourceCardInstanceId: candidate.sourceCardInstanceId }
      : {}),
    ...(candidate.sourceDefinitionId
      ? { sourceDefinitionId: candidate.sourceDefinitionId }
      : {}),
    selectedAtStateVersion: input.playerView.stateVersion,
    rootPlanInstanceId: result.portfolio.rootForegroundInstanceId!,
    executorInstanceId: executor.instanceId,
    stepId: result.route.step.stepId,
    routeKey: lease.routeKey,
    grossCredits: projection.grossLiquidCreditGain,
    creditsAfterCosts:
      input.playerView.own.credits - candidate.costProfile.creditCost,
  };
}

function residentBinding(portfolio?: ResidentPlanPortfolio) {
  const executor = portfolio?.instances.find(
    (p) =>
      p.instanceId === portfolio.executorInstanceId &&
      p.moduleId === "corp.economy" &&
      p.executionState === "executor",
  );
  const state = executor?.moduleState as EconomyState | undefined;
  return state?.kind === "economy" ? state.liquidGainContinuation : undefined;
}

function optionsFingerprint(input: AiDecisionInput): string {
  return JSON.stringify(
    input.playerView.pendingChoice?.options.map((o) => [
      o.id,
      o.value,
      o.selectable !== false,
      o.metadata?.amount,
    ]),
  );
}

export function resolveCorpLiquidGainWindow(
  context: PlanSchedulerContext,
  previous?: ResidentPlanPortfolio,
): EngineWindowResolution | undefined {
  const input = context.input;
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.resolutionKind !== "corp_credit_gain_allocation"
  )
    return undefined;
  if (automaticRunIncomeFacts(input)) return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  const binding = residentBinding(previous);
  const fail = (): never => {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((legal) => legal.type),
      unresolvedActionIds: action ? [action.actionId] : [],
      owner: "continuation",
      removalCondition:
        "Preserve the selected Corp economy liquidity route, exact source, execution lease and contiguous credit-gain windows before allocating its income.",
    });
  };
  if (
    !action ||
    !binding ||
    !previous ||
    binding.rootPlanInstanceId !== previous.rootForegroundInstanceId ||
    binding.executorInstanceId !== previous.executorInstanceId ||
    binding.sourceActionId !==
      previous.turnPlanExecutionLease?.currentBinding.actionId ||
    binding.routeKey !== previous.turnPlanExecutionLease?.routeKey ||
    binding.selectedAtStateVersion !== previous.stateVersion ||
    !binding.stepId ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !Number.isSafeInteger(binding.grossCredits) ||
    binding.grossCredits <= 0 ||
    !Number.isSafeInteger(binding.creditsAfterCosts) ||
    binding.creditsAfterCosts < 0
  )
    return fail();
  const events = input.playerView.publicEvents.filter(
    (e) =>
      e.stateVersionAfter > binding.selectedAtStateVersion &&
      e.stateVersionAfter <= input.playerView.stateVersion,
  );
  let version = binding.selectedAtStateVersion;
  let received = 0;
  let allocated = 0;
  let pending: (typeof events)[number]["publicPayload"]["creditGainReplacement"];
  for (const event of events) {
    if (
      event.stateVersionBefore !== version ||
      event.stateVersionAfter !== version + 1 ||
      event.publicPayload.actor !== "corp"
    )
      return fail();
    const current = event.publicPayload.creditGainReplacement;
    if (version === binding.selectedAtStateVersion) {
      if (
        event.type !== binding.sourceActionType ||
        !current?.opened ||
        current.opened.sourceCardInstanceId !== binding.sourceCardInstanceId ||
        current.opened.sourceDefinitionId !== binding.sourceDefinitionId
      )
        return fail();
    } else {
      const resolved = current?.resolved;
      if (
        event.type !== "resolve_choice" ||
        !resolved ||
        !pending?.opened ||
        resolved.choiceId !== pending.opened.choiceId ||
        resolved.requestedCredits !== pending.opened.requestedCredits ||
        resolved.redirectedCredits !== 0 ||
        ![resolved.interceptedCredits, resolved.poolCredits].every(
          (amount) => Number.isSafeInteger(amount) && amount >= 0,
        ) ||
        resolved.poolCredits + resolved.interceptedCredits !==
          resolved.requestedCredits ||
        resolved.sourceCardInstanceId !== binding.sourceCardInstanceId
      )
        return fail();
      received += resolved.poolCredits;
      allocated += resolved.requestedCredits;
    }
    pending = current;
    version = event.stateVersionAfter;
  }
  const opened = pending?.opened;
  if (
    version !== input.playerView.stateVersion ||
    opened?.choiceId !== choice.choiceId ||
    opened.sourceCardInstanceId !== binding.sourceCardInstanceId ||
    opened.sourceDefinitionId !== binding.sourceDefinitionId ||
    !Number.isSafeInteger(opened.requestedCredits) ||
    opened.requestedCredits <= 0 ||
    allocated + opened.requestedCredits > binding.grossCredits ||
    input.playerView.own.credits !== binding.creditsAfterCosts + received
  )
    return fail();
  // Exactly one option preserves the admitted immediate-liquidity outcome.
  // This is a bound policy, never a fallback for an unowned choice.
  const liquid = choice.options.filter(
    (o) => o.selectable !== false && o.value === 0 && o.metadata?.amount === 0,
  );
  if (
    liquid.length !== 1 ||
    choice.options.some(
      (o) =>
        typeof o.metadata?.amount !== "number" ||
        !Number.isSafeInteger(o.metadata.amount) ||
        o.metadata.amount < 0 ||
        o.metadata.amount > opened.requestedCredits,
    )
  )
    return fail();
  binding.choice = {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    stateVersion: input.playerView.stateVersion,
    optionsFingerprint: optionsFingerprint(input),
    selectedOptionId: liquid[0]!.id,
  };
  return {
    actionId: action.actionId,
    reasonCode: "corp_economy_bound_liquid_gain_continuation",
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

/** Payload-only; Economy bound the option before entering the Engine window. */
export function selectedCorpLiquidGainOption(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  if (automaticRunIncomeFacts(input))
    return selectedAutomaticRunIncome(input, action, portfolio);
  const binding = residentBinding(portfolio);
  const choice = binding?.choice;
  if (
    !choice ||
    choice.actionId !== action.actionId ||
    exactCurrentChoiceAction(input, input.playerView.pendingChoice) !==
      action ||
    choice.choiceId !== input.playerView.pendingChoice?.choiceId ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.optionsFingerprint !== optionsFingerprint(input)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the exact option already bound by the selected Corp economy continuation.",
    );
  return [choice.selectedOptionId];
}
