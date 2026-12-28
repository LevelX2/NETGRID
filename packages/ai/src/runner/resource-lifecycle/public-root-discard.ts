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
    (p?.runnerDiscardForRootTrash !== true &&
      p?.runnerDiscardForBlackIce !== true) ||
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
  const location =
    typeof p.targetCardId === "string"
      ? findVisibleCorpServerCard(input, p.targetCardId)
      : undefined;
  const target = location?.card;
  if (
    !sourceId ||
    action.source !== sourceId ||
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
  const blackIce = p.runnerDiscardForBlackIce === true;
  if (
    blackIce &&
    (target.type !== "ice" ||
      !target.subtypes?.some((s) => s.replaceAll(" ", "_") === "black_ice"))
  )
    return;
  const under = blackIce
    ? p.runnerRootTrashDiscardPrice < p.runnerRootTrashThreshold
    : p.runnerRootTrashDiscardPrice <= p.runnerRootTrashThreshold;
  const opensCentral =
    blackIce &&
    target.rezzed === true &&
    (location?.server.id === "hq" || location?.server.id === "rd") &&
    location.server.ice.length === 1 &&
    (input.playerView.own.clicks ?? 0) >= 2 &&
    input.playerView.own.gripOrHq.length >= 4 &&
    target.effectiveRunQuote?.subroutines.some(
      (sub) => sub.type === "end_the_run" || sub.type === "do_damage",
    ) === true &&
    !input.playerView.own.rig?.some(
      (card) => card.known && card.subtypes?.includes("icebreaker"),
    );
  const visibleValue =
    targetRule?.runnerStartAdvancementDebit &&
    (target.advancementCounters ?? 0) > 0
      ? (target.advancementCounters ?? 0) * 75
      : target.rezzed
        ? 100
        : 60;
  const value =
    (opensCentral ? 500 : 0) +
    visibleValue +
    (target.cost ?? target.rezCost ?? 0) * 12 -
    p.runnerRootTrashDiscardPrice * 4;
  return {
    lifecycleId: `discard-${blackIce ? "black-ice" : "public-root"}:${sourceId}:${target.instanceId}:${discard.instanceId}`,
    sourceCardInstanceId: sourceId,
    definitionId,
    phase: under ? "retain" : "leave_play",
    actionIds: under ? [] : [action.actionId],
    ...(under ? { rejectedActionIds: [action.actionId] } : {}),
    priorityClass:
      !under &&
      (opensCentral ||
        (target.rezzed &&
          targetRule?.runnerStartAdvancementDebit &&
          (target.advancementCounters ?? 0) >= 2))
        ? "P4"
        : "P5",
    value: under ? 0 : value,
    evidenceCodes: [
      blackIce
        ? under
          ? "runner_discard_below_black_ice_rez"
          : "runner_exact_discard_removes_public_black_ice"
        : under
          ? "runner_discard_no_effect_not_strictly_above_price"
          : "runner_public_root_remove_without_run_exact_discard",
    ],
  };
}
