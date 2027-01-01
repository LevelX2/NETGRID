import type { AiDecisionInput } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { PlanSchedulerResult } from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { tacticalEvidenceRefs } from "../../plans/corp-tactical-module-support";
import { punishExecutionForAction } from "./punish-route-facts";
import type { PunishState } from "./punish-types";

/** Only a choice opened by the command just played can use its order.
 * Later Corp actions require a new quote from the campaign. */
export function immediatePunishOrder(
  previous: ResidentPlanPortfolio | undefined,
  stateVersion: number,
) {
  if (previous?.side !== "corp" || previous.stateVersion + 1 !== stateVersion)
    return;
  const leaf = previous.instances.find(
    (p) => p.instanceId === previous.executorInstanceId,
  );
  const root = previous.instances.find(
    (p) => p.instanceId === previous.rootForegroundInstanceId,
  );
  if (
    leaf?.moduleId !== "corp.execute_punish_sequence" ||
    leaf.executionState !== "executor" ||
    root?.moduleId !== "corp.punish_campaign" ||
    leaf.parentInstanceId !== root.instanceId ||
    !leaf.parentNeedId ||
    !root.openNeedIds.includes(leaf.parentNeedId)
  )
    return;
  const issued = (root.moduleState as PunishState).signal.routeContract;
  const route = (leaf.moduleState as PunishState).signal.routeContract;
  const head = issued?.order?.[0];
  const command = previous.turnPlanExecutionLease?.currentBinding;
  if (
    !issued ||
    !head ||
    !issued.currentHeadActionId ||
    issued.quoteStatus !== "complete" ||
    issued.horizon !== "execute" ||
    issued.executionNeedId !== leaf.parentNeedId ||
    issued.quoteStateVersion !== previous.stateVersion ||
    route?.currentHeadActionId !== issued.currentHeadActionId ||
    route.routeId !== issued.routeId ||
    route.executionNeedId !== issued.executionNeedId ||
    route.quoteStateVersion !== issued.quoteStateVersion ||
    head.stepId !== route.currentHeadStepId ||
    head.sourceCardInstanceId !== route.currentSourceInstanceId ||
    head.sourceCardDefinitionId !== route.currentSourceDefinitionId ||
    (command &&
      (command.actionId !== issued.currentHeadActionId ||
        command.stateVersion !== previous.stateVersion))
  )
    return;
  return { root, leaf, head, issued };
}

/** Once the planner chose a command, only its own quote may bind a later choice. */
export function bindSelectedCorpPunishRoute(
  input: AiDecisionInput,
  result: PlanSchedulerResult,
) {
  if (input.side !== "corp" || result.lane !== "plan") return;
  const { portfolio, route, selectedAssessment } = result;
  const leaf = portfolio.instances.find(
    (p) => p.instanceId === route.planInstanceId,
  );
  if (leaf?.moduleId !== "corp.execute_punish_sequence") return;
  const { signal } = leaf.moduleState as PunishState;
  if (!signal.executionAlternatives && !signal.displacedActionIds) return;
  const root = portfolio.instances.find(
    (p) => p.instanceId === leaf.parentInstanceId,
  );
  const selected = punishExecutionForAction(
    signal,
    route.head.actionId,
    input.playerView.stateVersion,
  );
  if (
    !selected ||
    root?.moduleId !== "corp.punish_campaign" ||
    selected.routeContract?.executionNeedId !== leaf.parentNeedId
  )
    throw new PlanResolutionFailure("invalid_support_graph", {
      owner: "support_graph",
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      planInstanceId: leaf.instanceId,
      unresolvedActionIds: [route.head.actionId],
      removalCondition:
        "Bind the selected quoted Punish head to its current campaign and execution need.",
    });
  const {
    executionAlternatives: _choices,
    displacedActionIds: _others,
    ...bound
  } = selected;
  bound.actionIds = [route.head.actionId];
  const evidence = bound.evidenceCodes ?? [bound.evidenceCode];
  for (const plan of [root, leaf]) {
    (plan.moduleState as PunishState).signal = bound;
    plan.evidenceRefs = tacticalEvidenceRefs(evidence);
  }
  selectedAssessment.evidenceCodes = evidence;
  selectedAssessment.withinClassValue = bound.value;
  selectedAssessment.feasibility.confidence = bound.guarantee;
  selectedAssessment.expectedOutcome = {
    ...selectedAssessment.expectedOutcome,
    minimumValue: bound.value,
    expectedValue: bound.value,
    maximumValue: bound.value,
    guarantee: bound.guarantee,
  };
}
