import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  ChoiceOption,
  LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { visibleCorpOperationSource } from "../../runtime/corp-operation-origin";

function isCounterWipe(input: AiDecisionInput, action: LegalAction) {
  const current = visibleCorpOperationSource(input, action);
  const id = current?.card.definitionId;
  return (
    id !== undefined &&
    planningCardByDefinitionId(id)?.engine.corpUtility?.kind ===
      "selective_virus_counter_removal" &&
    action.expiresAtStateVersion === input.playerView.stateVersion
  );
}

export function selectiveVirusStartAction(input: AiDecisionInput) {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_draw.mandatory_draw" ||
    input.playerView.pendingChoice
  )
    return;
  const draw = input.legalActions.find((a) => a.type === "mandatory_draw");
  const offers = input.legalActions.filter(
    (a) =>
      a.payload?.selectiveVirusRemovalMode === "turn_start" &&
      a.costs[0]?.clicks === 0 &&
      isCounterWipe(input, a),
  );
  if (!draw || !offers.length) return;
  const demand = input.playerView.corpMandatoryGrossDrawCount ?? 1;
  const remaining = input.playerView.own.stackOrRdCount ?? 0;
  // Do not pay a six-credit emergency premium unless it changes a loss on mandatory draw.
  if (demand <= remaining)
    return {
      action: draw,
      reason: "corp_virus_wipe_declines_unneeded_start_premium",
    };
  const feasible = offers.filter((a) => {
    const relief = a.payload?.selectiveVirusDrawRelief;
    return (
      typeof relief === "number" &&
      relief > 0 &&
      demand - relief <= remaining &&
      (a.costs[0]?.credits ?? Infinity) <= input.playerView.own.credits
    );
  });
  const action = feasible.sort(
    (a, b) =>
      (a.costs[0]?.credits ?? 0) - (b.costs[0]?.credits ?? 0) ||
      a.actionId.localeCompare(b.actionId),
  )[0];
  return action
    ? { action, reason: "corp_virus_wipe_preserves_mandatory_draw" }
    : {
        action: draw,
        reason: "corp_virus_wipe_cannot_cover_mandatory_draw_gap",
      };
}

// The virus owner takes only a certified rescue. Ordinary selective
// removal still belongs to Defense, including its legacy recommendation.
export function selectiveDrawRescue(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const view = input.playerView;
  const gross = view.corpMandatoryGrossDrawCount;
  const relief = action.payload?.selectiveVirusDrawRelief;
  return (
    action.payload?.selectiveVirusRemovalMode === "main" &&
    view.timingPoint === "corp_action.main" &&
    !view.pendingChoice &&
    actionMatchesCurrentDecision(input, action) &&
    isCounterWipe(input, action) &&
    gross !== undefined &&
    gross > view.own.stackOrRdCount &&
    typeof relief === "number" &&
    Number.isSafeInteger(relief) &&
    gross - relief <= view.own.stackOrRdCount
  );
}

export function selectiveVirusRemovalPlan(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const id = candidate.sourceDefinitionId;
  if (
    !action ||
    id === undefined ||
    action.payload?.selectiveVirusRemovalMode !== "main" ||
    !isCounterWipe(input, action) ||
    selectiveDrawRescue(input, action)
  )
    return;
  const value = action.payload.selectiveVirusRemovalPressure;
  if (
    typeof value !== "number" ||
    value < 55 ||
    typeof candidate.costProfile.creditCost !== "number"
  )
    return;
  const adjusted = value - (candidate.costProfile.creditCost ?? 0) * 9;
  return adjusted >= 55
    ? {
        kind: "generic",
        phase: "remove_selective_virus",
        defenseId: `remove-selective-virus:${action.actionId}`,
        serverId: "rd",
        sourceDefinitionIds: [id],
        actionIds: [action.actionId],
        urgent: false,
        value: adjusted,
        evidenceCode: "corp_selective_virus_removal_visible_pressure",
      }
    : undefined;
}

export function selectiveVirusMarkers(
  input: AiDecisionInput,
  options: readonly ChoiceOption[],
  max: number,
) {
  const view = input.playerView;
  const emergency =
    view.timingPoint === "corp_draw.mandatory_draw" ||
    (view.corpMandatoryGrossDrawCount !== undefined &&
      view.corpMandatoryGrossDrawCount > view.own.stackOrRdCount);
  return options
    .map((option) => ({
      option,
      relief: option.metadata?.secondaryAmount ?? 0,
      value:
        (option.metadata?.secondaryAmount ?? 0) * 38 +
        (["cam", "thought", "doom", "vienna"].includes(
          option.metadata?.optionKind ?? "",
        )
          ? 30
          : 10),
    }))
    .sort(
      (a, b) =>
        (emergency ? b.relief - a.relief : 0) ||
        b.value - a.value ||
        a.option.id.localeCompare(b.option.id),
    )
    .slice(0, max)
    .map((e) => e.option.id);
}
