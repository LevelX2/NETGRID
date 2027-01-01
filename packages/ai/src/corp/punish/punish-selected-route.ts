import type { AiDecisionInput } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { PlanSchedulerResult } from "../../plans/plan-scheduler";
import { tacticalEvidenceRefs } from "../../plans/corp-tactical-module-support";
import { punishExecutionForAction } from "./punish-route-facts";
import type { PunishState } from "./punish-types";

/** Once the planner chose a command, only its own quote may bind a later bid. */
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
