import { isChoiceSourceOf, isBoundChoiceSource } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpStartDrawDefenseSearchServerId } from "../defense/defense-start-draw-need";
import { corpStartDrawAgendaSearchServerId } from "../score/score-start-draw-need";
import type { CorpHandManagementSignal } from "./hand-management-types";

export function corpOptionalStartDrawSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !isChoiceSourceOf(choice?.source, "scored_agenda.start_draw_choice")
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((candidate) => candidate.type),
      owner: "window_resolution",
      removalCondition:
        "Publish the exact current Engine action for the optional Corp start draw.",
    });
  }
  const quote = choice.corpStartDrawQuote;
  const own = input.playerView.own;
  if (
    !quote ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !["draw", "skip"].every((id) =>
      choice.options.some(
        (option) => option.id === id && option.selectable !== false,
      ),
    ) ||
    quote.observedAtStateVersion !== input.playerView.stateVersion ||
    !isBoundChoiceSource(choice.source, "scored_agenda.start_draw_choice", {
      sourceCardId: quote.sourceCardInstanceId,
      stateVersion: quote.observedAtStateVersion,
    }) ||
    !Number.isSafeInteger(quote.additionalDrawCount) ||
    quote.additionalDrawCount <= 0 ||
    ![quote.committedDrawCount, quote.mandatoryDrawCount].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    (quote.franchiseCounters !== undefined &&
      (!Number.isSafeInteger(quote.franchiseCounters) ||
        quote.franchiseCounters < 1 ||
        quote.additionalDrawCount !== 1)) ||
    quote.committedDrawCount < quote.mandatoryDrawCount ||
    ![own.stackOrRdCount, own.maxHandSize].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Hand owner requires the exact Engine start-draw quote, including mandatory and already committed draws.",
    );
  }
  const projectedHand = own.gripOrHq.length + quote.committedDrawCount;
  const hasCapacity =
    projectedHand + quote.additionalDrawCount <= own.maxHandSize;
  // Preserve two further turns at the currently quoted mandatory draw rate.
  const preservesHorizon =
    own.stackOrRdCount - quote.committedDrawCount - quote.additionalDrawCount >=
    2 * Math.max(1, quote.mandatoryDrawCount);
  const searchServerId = corpStartDrawAgendaSearchServerId(input);
  const lowHand = projectedHand <= 2;
  const defenseSearchServerId =
    hasCapacity && preservesHorizon && !lowHand && !searchServerId
      ? corpStartDrawDefenseSearchServerId(input)
      : undefined;
  const additionalDrawDecision =
    hasCapacity &&
    preservesHorizon &&
    (lowHand ||
      searchServerId !== undefined ||
      defenseSearchServerId !== undefined)
      ? "draw"
      : "skip";
  const additionalDrawReason = !hasCapacity
    ? "no_hand_capacity"
    : !preservesHorizon
      ? "preserve_draw_horizon"
      : lowHand
        ? "refill_low_hand"
        : searchServerId
          ? `agenda_search:${searchServerId}`
          : defenseSearchServerId
            ? `central_defense_search:${defenseSearchServerId}`
            : "no_concrete_draw_need";
  const franchise = quote.franchiseCounters;
  const lethalDraw =
    own.stackOrRdCount < quote.committedDrawCount + quote.additionalDrawCount &&
    own.stackOrRdCount >= quote.committedDrawCount;
  // A finite marker is most valuable when the normal draw would lose.
  // A full HQ alone does not justify spending one before the Corp can act.
  const selectedOptionId =
    franchise === undefined
      ? additionalDrawDecision
      : lethalDraw
        ? "skip"
        : "draw";
  const reason =
    franchise === undefined
      ? additionalDrawReason
      : lethalDraw
        ? "avoid_immediate_deckout"
        : "preserve_franchise_counter";
  return {
    handPlanId: `optional-start-draw:${choice.choiceId}`,
    phase: "optional_start_draw_window",
    actionIds: [action.actionId],
    exactActionRoute: true,
    agendaCount: own.gripOrHq.filter(
      (card) => card.known && card.type === "agenda",
    ).length,
    handSize: own.gripOrHq.length,
    maximumHandSize: own.maxHandSize,
    concretePurposeCode: `corp_optional_start_draw:${reason}`,
    optionalStartDrawChoiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      selectedOptionId,
    },
    value: 1000,
    evidenceCode: `corp_optional_start_draw:${selectedOptionId}:${reason}`,
  };
}
