import { scoreOperationHostingBinding } from "./score-host-operations";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { AiDecisionInput, CanonicalCapabilityId } from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { corpScoredAgendaFreeRezDefenseTarget } from "../defense/scored-agenda-free-rez-defense-target";
import { corpScoredAgendaIceMarkDefenseTarget } from "../defense/corp-defense-domain-signals";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { type PlanSchedulerResult } from "../../plans/plan-scheduler";
import {
  corpScoredAgendaFreeRezProfile,
  corpScoredAgendaHqShuffleProfile,
  corpScoredAgendaIceMarkProfile,
} from "../../runtime/corp-canonical-card-facts";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import { visibleInstalledCard } from "../../runtime/visible-action-facts";
import { corpHandDispositionScore } from "../hand-management/hand-disposition-score";
import { protectedScoreShuffle, scoreShuffleAlternatives } from "../defense/score-shuffle-protection";
import { corpScoreDrawBinding } from "./score-draw-choice";
export function bindSelectedCorpScoreChoiceContinuation(
  input: AiDecisionInput,
  result: PlanSchedulerResult,
  discardKeepScore: DiscardKeepScorer | undefined,
): void {
  if (result.lane !== "plan") return;
  const continuationFamily =
    result.route.head.semanticActionType === "score.agenda"
      ? "corp_scored_agenda_on_score"
      : [
            "score_conversion.move_advancement",
            "score_conversion.place_advancement",
          ].includes(result.route.head.semanticActionType)
        ? "corp_advancement_counter"
        : undefined;
  if (continuationFamily === undefined) {
    return;
  }
  const executor = result.portfolio.instances.find(
    (instance) =>
      instance.instanceId === result.portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: {
          agendaInstanceId?: unknown;
          fundingGap?: unknown;
          terminalScore?: unknown;
          advancementCounterChoiceBinding?: {
            kind?: unknown;
            sourceCardId?: unknown;
            targetCardId?: unknown;
            amount?: unknown;
            placements?: unknown;
          };
        };
        choiceContinuation?: {
          family?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          originSourceCardId?: unknown;
          targetCardId?: unknown;
          sourceCardId?: unknown;
          amount?: unknown;
          placements?: unknown;
          freeRezChoiceBinding?: unknown;
          iceMarkChoiceBinding?: unknown;
          hqAgendaShuffleChoiceBinding?: unknown;
          scoreDrawChoiceBinding?: unknown;
          scoreOperationHostingBinding?: unknown;
        };
      }
    | undefined;
  const targetCardId =
    typeof moduleState?.signal?.agendaInstanceId === "string"
      ? moduleState.signal.agendaInstanceId
      : undefined;
  const selectedAction = input.legalActions.find(
    (action) => action.actionId === result.route.head.actionId,
  );
  const exactScoreAction =
    continuationFamily !== "corp_scored_agenda_on_score" ||
    (selectedAction?.type === "score_agenda" &&
      selectedAction.source === targetCardId &&
      selectedAction.payload?.cardId === targetCardId);
  const moveBinding = moduleState?.signal?.advancementCounterChoiceBinding;
  const exactMoveBinding =
    result.route.head.semanticActionType !==
      "score_conversion.move_advancement" ||
    (moveBinding?.kind === "move_advancement" &&
      typeof moveBinding.sourceCardId === "string" &&
      moveBinding.sourceCardId.length > 0 &&
      moveBinding.targetCardId === targetCardId &&
      typeof moveBinding.amount === "number" &&
      Number.isSafeInteger(moveBinding.amount) &&
      moveBinding.amount > 0);
  const exactPlacementBinding =
    result.route.head.semanticActionType !==
      "score_conversion.place_advancement" ||
    (moveBinding?.kind === "place_advancement" &&
      Array.isArray(moveBinding.placements) &&
      moveBinding.placements.length > 0 &&
      moveBinding.placements.every(
        (entry) =>
          entry !== null &&
          typeof entry === "object" &&
          typeof entry.targetCardId === "string" &&
          entry.targetCardId.length > 0 &&
          Number.isSafeInteger(entry.amount) &&
          entry.amount > 0,
      ) &&
      moveBinding.placements.some(
        (entry) => entry.targetCardId === targetCardId,
      ));
  if (
    !executor ||
    executor.side !== "corp" ||
    !actionMatchesCurrentDecision(input, selectedAction) ||
    moduleState?.kind !== "score" ||
    !targetCardId ||
    !exactScoreAction ||
    !exactMoveBinding ||
    !exactPlacementBinding
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "continuation",
      removalCondition:
        "A selected Corp score or advancement-conversion action must belong to the resident score executor and expose its exact agenda target.",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
    });
  }
  const sourceDefinitionId = selectedAction?.source
    ? visibleInstalledCard(input, selectedAction.source)?.definitionId
    : undefined;
  const freeRezProfile =
    continuationFamily === "corp_scored_agenda_on_score" &&
    moduleState.signal?.terminalScore !== true
      ? corpScoredAgendaFreeRezProfile(sourceDefinitionId)
      : undefined;
  const freeRezTarget = freeRezProfile
    ? corpScoredAgendaFreeRezDefenseTarget(input, targetCardId)
    : undefined;
  const iceMarkProfile =
    continuationFamily === "corp_scored_agenda_on_score"
      ? corpScoredAgendaIceMarkProfile(sourceDefinitionId)
      : undefined;
  const iceMarkTarget = iceMarkProfile
    ? corpScoredAgendaIceMarkDefenseTarget({
        input,
        sourceAgendaId: targetCardId,
        targetPurpose: iceMarkProfile.targetPurpose,
        targetPreferences: iceMarkProfile.targetPreferences,
      })
    : undefined;
  const hqShuffleProfile =
    continuationFamily === "corp_scored_agenda_on_score"
      ? corpScoredAgendaHqShuffleProfile(sourceDefinitionId)
      : undefined;
  const scoredAgendaPoints =
    selectedAction?.source !== undefined
      ? (visibleInstalledCard(input, selectedAction.source)?.agendaPoints ??
        (sourceDefinitionId
          ? planningCardFactsByDefinitionId(sourceDefinitionId)?.agendaPoints
          : undefined) ??
        0)
      : 0;
  const hqAgendaShuffleChoiceBinding = hqShuffleProfile
    ? corpScoredAgendaHqShuffleChoiceBinding({
        input: corpPostScoreHandDispositionInput(input, scoredAgendaPoints),
        agendaId: targetCardId,
        profile: hqShuffleProfile,
        fundingGap:
          typeof moduleState.signal?.fundingGap === "number" &&
          Number.isFinite(moduleState.signal.fundingGap)
            ? Math.max(0, moduleState.signal.fundingGap)
            : 0,
        discardKeepScore,
      })
    : undefined;
  const scoreDrawChoiceBinding =
    continuationFamily === "corp_scored_agenda_on_score" &&
    moduleState.signal?.terminalScore !== true
      ? corpScoreDrawBinding(input, sourceDefinitionId, selectedAction)
      : undefined;
  const hostingBinding = continuationFamily === "corp_scored_agenda_on_score"
    ? scoreOperationHostingBinding(input, sourceDefinitionId, selectedAction) : undefined;
  moduleState.choiceContinuation = {
    family: continuationFamily,
    selectedActionId: result.route.head.actionId,
    selectedAtStateVersion: input.playerView.stateVersion,
    targetCardId,
    ...(scoreDrawChoiceBinding ? { scoreDrawChoiceBinding } : {}),
    ...(hostingBinding ? { scoreOperationHostingBinding: hostingBinding } : {}),
    ...(continuationFamily === "corp_advancement_counter"
      ? { originSourceCardId: selectedAction!.source }
      : {}),
    ...(moveBinding?.kind === "move_advancement"
      ? {
          sourceCardId: moveBinding.sourceCardId,
          amount: moveBinding.amount,
        }
      : {}),
    ...(moveBinding?.kind === "place_advancement" &&
    Array.isArray(moveBinding.placements)
      ? { placements: moveBinding.placements }
      : {}),
    ...(freeRezProfile && freeRezTarget
      ? {
          freeRezChoiceBinding: {
            sourceCapabilityId: freeRezProfile.sourceCapabilityId,
            targetPurpose: freeRezProfile.targetPurpose,
            targetCardId: freeRezTarget.card.instanceId,
            targetDefinitionId: freeRezTarget.card.definitionId,
            selectedVariantId: freeRezTarget.selectedVariantId,
            selectedOptionId: `rez_${freeRezTarget.card.instanceId}_${freeRezTarget.selectedVariantId}`,
          },
        }
      : {}),
    ...(iceMarkProfile && iceMarkTarget
      ? {
          iceMarkChoiceBinding: {
            sourceCapabilityId: iceMarkProfile.sourceCapabilityId,
            targetPurpose: iceMarkProfile.targetPurpose,
            targetCardId: iceMarkTarget.instanceId,
            targetDefinitionId: iceMarkTarget.definitionId,
          },
        }
      : {}),
    ...(hqAgendaShuffleChoiceBinding ? { hqAgendaShuffleChoiceBinding } : {}),
  };
}

function corpPostScoreHandDispositionInput(
  input: AiDecisionInput,
  scoredAgendaPoints: number,
): AiDecisionInput {
  if (scoredAgendaPoints <= 0) return input;
  return {
    ...input,
    playerView: {
      ...input.playerView,
      own: {
        ...input.playerView.own,
        agendaPoints: input.playerView.own.agendaPoints + scoredAgendaPoints,
      },
    },
  };
}

function corpScoredAgendaHqShuffleChoiceBinding(params: {
  input: AiDecisionInput;
  agendaId: string;
  profile: NonNullable<ReturnType<typeof corpScoredAgendaHqShuffleProfile>>;
  fundingGap: number;
  discardKeepScore: DiscardKeepScorer | undefined;
}): {
  sourceCapabilityId: CanonicalCapabilityId;
  creditPerAgendaPoint: number;
  selectedCardInstanceIds: string[];
} {
  const agendaCards = params.input.playerView.own.gripOrHq.filter(
    (card) => card.known && card.type === "agenda",
  );
  if (agendaCards.length === 0) {
    return {
      sourceCapabilityId: params.profile.sourceCapabilityId,
      creditPerAgendaPoint: params.profile.creditPerAgendaPoint,
      selectedCardInstanceIds: [],
    };
  }
  if (!params.discardKeepScore) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: params.input.side,
      stateVersion: params.input.playerView.stateVersion,
      timingPoint: params.input.playerView.timingPoint,
      legalActionTypes: params.input.legalActions.map((action) => action.type),
      owner: "plan_module",
      removalCondition:
        "The Corp score plan requires the strategic hand scorer before it can bind an optional scored-agenda HQ disposition.",
    });
  }
  const ranked = agendaCards
    .map((card) => ({
      card,
      disposition: corpHandDispositionScore({
        input: params.input,
        card,
        destination: "rd_shuffle",
        baseKeepScore: params.discardKeepScore!(params.input, card),
      }),
    }))
    .sort(
      (left, right) =>
        left.disposition.destinationAdjustment -
          right.disposition.destinationAdjustment ||
        left.card.instanceId.localeCompare(right.card.instanceId),
    );
  const available = ranked
    .filter(
      ({ disposition }) =>
        !disposition.evidence.some(
          (code) =>
            code === "corp_hand_destination_matchpoint_protected" ||
            code === "corp_hand_destination_current_plan_protected",
        ),
    )
    .map(({ card }) => card.instanceId);
  const protectedLine =
    params.input.profileId === "corp-maestro-v0.1-hard" &&
    protectedScoreShuffle(
      scoreShuffleAlternatives(
        params.input,
        params.agendaId,
        params.profile.creditPerAgendaPoint,
        params.input.playerView.own.credits,
        available,
      ),
    );
  if (protectedLine)
    return {
      sourceCapabilityId: params.profile.sourceCapabilityId,
      creditPerAgendaPoint: params.profile.creditPerAgendaPoint,
      selectedCardInstanceIds: [...protectedLine.cardIds],
    };
  let remainingFundingGap = params.fundingGap;
  const selectedCardInstanceIds: string[] = [];
  for (const candidate of ranked) {
    const protectedByCurrentScoreLine = candidate.disposition.evidence.some(
      (code) =>
        code === "corp_hand_destination_matchpoint_protected" ||
        code === "corp_hand_destination_current_plan_protected",
    );
    const agendaPoints =
      candidate.card.agendaPoints ??
      (candidate.card.definitionId
        ? planningCardFactsByDefinitionId(candidate.card.definitionId)
            ?.agendaPoints
        : undefined) ??
      0;
    const creditGain = agendaPoints * params.profile.creditPerAgendaPoint;
    const fundingCreditValue = Math.min(remainingFundingGap, creditGain) * 60;
    const dispositionIsProductive =
      candidate.disposition.terminalRelocation?.lowerDestinationExposure ===
        true ||
      candidate.disposition.destinationAdjustment < 0 ||
      (remainingFundingGap > 0 &&
        candidate.disposition.destinationAdjustment - fundingCreditValue < 0);
    if (protectedByCurrentScoreLine || !dispositionIsProductive) continue;
    selectedCardInstanceIds.push(candidate.card.instanceId);
    remainingFundingGap = Math.max(0, remainingFundingGap - creditGain);
  }
  // No current-turn score remains after this zero-click choice. Keeping every
  // agenda in HQ with an empty R&D loses at the next mandatory draw; return
  // the least costly exact disposition even when ordinary funding is covered.
  if (
    selectedCardInstanceIds.length === 0 &&
    params.input.playerView.own.stackOrRdCount === 0 &&
    params.input.playerView.own.clicks === 0 &&
    params.input.playerView.own.agendaPoints <
      params.input.playerView.agendaPointsToWin
  ) {
    selectedCardInstanceIds.push(ranked[0]!.card.instanceId);
  }
  return {
    sourceCapabilityId: params.profile.sourceCapabilityId,
    creditPerAgendaPoint: params.profile.creditPerAgendaPoint,
    selectedCardInstanceIds,
  };
}
