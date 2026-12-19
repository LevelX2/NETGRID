import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  PlanSchedulerContext,
  EngineWindowResolution,
} from "../../plans/plan-scheduler";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { EconomyState } from "./economy-types";

function fundingState(portfolio: ResidentPlanPortfolio | undefined) {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.economy",
  );
  const state = executor?.moduleState as EconomyState | undefined;
  if (state?.kind !== "economy" || state.need.kind === "develop_liquidity")
    return;
  const fact = state.need.routeAssessment.selfDamageFunding;
  return fact
    ? {
        executor: executor!,
        state,
        assessment: state.need.routeAssessment,
        fact,
      }
    : undefined;
}
export function resolveRunnerFundingDamageChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const input = context.input,
    choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    input.playerView.run !== undefined ||
    choice?.source !== "v120.event_modification.prevent"
  )
    return;
  const fail = (): never => {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: input.legalActions
        .filter((a) => a.type === "resolve_choice")
        .map((a) => a.actionId),
      owner: "window_resolution",
      removalCondition:
        "Preserve the selected self-damage Funding executor, source, response order and current native prevention offer.",
    });
  };
  const bound = fundingState(previous);
  if (!bound) {
    const sourceWasBound = previous?.instances.some((i) => {
      const state = i.moduleState as EconomyState | undefined;
      return (
        i.moduleId === "runner.economy" &&
        state?.kind === "economy" &&
        state.need.kind !== "develop_liquidity" &&
        state.need.routeAssessment.selfDamageFunding !== undefined &&
        state.need.routeAssessment.selfDamageFunding.sourceCardInstanceId ===
          choice.sourceCardInstanceId
      );
    });
    if (sourceWasBound) return fail();
    return;
  }
  const action = exactCurrentChoiceAction(input, choice);
  const n = input.playerView.stateVersion - bound.fact.sourceStateVersion - 1;
  const response = bound.fact.outcome.responses[n];
  if (
    !action ||
    !response ||
    choice.sourceCardInstanceId !== bound.fact.sourceCardInstanceId ||
    choice.sourceCardDefinitionId !== bound.fact.sourceDefinitionId ||
    previous!.stateVersion !== input.playerView.stateVersion - 1 ||
    !previous!.instances.some(
      (i) =>
        i.instanceId === previous!.rootForegroundInstanceId &&
        i.side === "runner",
    ) ||
    bound.state.need.kind !== "parent_plan_support" ||
    bound.executor.parentInstanceId !== bound.state.need.parentPlanInstanceId ||
    previous!.rootForegroundInstanceId !== bound.state.need.parentPlanInstanceId
  )
    return fail();
  const option = choice.options.find((o) =>
    response.sourceCardInstanceId
      ? o.runnerPreventionQuote?.sourceCardInstanceId ===
          response.sourceCardInstanceId &&
        o.metadata?.amount === response.amount
      : o.id === "pass",
  );
  if (!option || option.selectable === false) return fail();
  bound.assessment.selfDamageResponseBinding = {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    stateVersion: input.playerView.stateVersion,
    optionId: option.id,
  };
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_funding_damage",
    origin: {
      rootPlanInstanceId: previous!.rootForegroundInstanceId!,
      leafPlanInstanceId: bound.executor.instanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}
export function selectedRunnerFundingDamageResponse(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] | undefined {
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.pendingChoice?.source !== "v120.event_modification.prevent"
  )
    return;
  const bound = fundingState(portfolio);
  if (!bound) return;
  const b = bound.assessment.selfDamageResponseBinding,
    choice = input.playerView.pendingChoice;
  if (
    !b ||
    b.actionId !== action.actionId ||
    b.choiceId !== choice?.choiceId ||
    b.stateVersion !== input.playerView.stateVersion ||
    !choice.options.some((o) => o.id === b.optionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use the exact damage response already bound by the Funding owner.",
    );
  return [b.optionId];
}
