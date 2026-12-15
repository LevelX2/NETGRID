import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { findVisibleCorpServerCard } from "../../runtime/visible-card-lookup";
import type { RunnerResourceLifecycleSignal } from "./resource-lifecycle-types";

export function publicRootDiscardSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction | undefined,
): RunnerResourceLifecycleSignal | undefined {
  const p = action?.payload;
  if (
    p?.runnerDiscardForRootTrash !== true ||
    !actionMatchesCurrentDecision(input, action) ||
    candidate.planOwnerBinding?.owner !== "runner.resource_lifecycle"
  )
    return;
  const sourceId = candidate.sourceCardInstanceId,
    definitionId = candidate.sourceDefinitionId;
  const discard = input.playerView.own.gripOrHq.find(
    (c) =>
      c.known &&
      c.instanceId === p.runnerRootTrashDiscardId &&
      c.definitionId === p.runnerRootTrashDiscardDefinitionId,
  );
  const target =
    typeof p.targetCardId === "string"
      ? findVisibleCorpServerCard(input, p.targetCardId)?.card
      : undefined;
  if (
    !sourceId ||
    definitionId === undefined ||
    !discard?.known ||
    !target?.known ||
    target.definitionId !== p.runnerRootTrashTargetDefinitionId ||
    typeof p.runnerRootTrashDiscardPrice !== "number" ||
    typeof p.runnerRootTrashThreshold !== "number"
  )
    return;
  const targetRule =
    target.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(target.definitionId)?.engine;
  const under = p.runnerRootTrashDiscardPrice <= p.runnerRootTrashThreshold;
  const visibleValue =
    targetRule?.runnerStartAdvancementDebit &&
    (target.advancementCounters ?? 0) > 0
      ? (target.advancementCounters ?? 0) * 75
      : target.rezzed
        ? 100
        : 60;
  const value =
    visibleValue +
    (target.cost ?? target.rezCost ?? 0) * 12 -
    p.runnerRootTrashDiscardPrice * 4;
  return {
    lifecycleId: `discard-public-root:${sourceId}:${action.actionId}`,
    sourceCardInstanceId: sourceId,
    definitionId,
    phase: under ? "retain" : "leave_play",
    actionIds: under ? [] : [action.actionId],
    ...(under ? { rejectedActionIds: [action.actionId] } : {}),
    priorityClass:
      !under &&
      target.rezzed &&
      targetRule?.runnerStartAdvancementDebit &&
      (target.advancementCounters ?? 0) >= 2
        ? "P4"
        : "P5",
    value: under ? 0 : value,
    evidenceCodes: [
      under
        ? "runner_discard_no_effect_not_strictly_above_price"
        : "runner_public_root_remove_without_run_exact_discard",
    ],
  };
}
