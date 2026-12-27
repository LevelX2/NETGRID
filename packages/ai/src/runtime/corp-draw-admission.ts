export const CORP_DRAW_ADMISSION_SCHEMA_VERSION =
  "corp-draw-admission-v2" as const;

export type CorpDrawAdmissionPriority = "P1" | "P2" | "P3" | "P4" | "P5" | "P6";

export type CorpDrawAdmissionPurpose =
  | "score_defense_answer_search"
  | "central_defense_answer_search"
  | "agenda_search"
  | "punish_component_search";

export type CorpDrawCapacityReleaseRoute = {
  actionId: string;
  priorityClass: CorpDrawAdmissionPriority;
  clickCost: number;
  netHandDelta: number;
  withinClassValue: number;
};

export type CorpDrawAdmissionAssessment = {
  schemaVersion: typeof CORP_DRAW_ADMISSION_SCHEMA_VERSION;
  routeId: string;
  ownerModuleId: "corp.defend_servers" | "corp.hand_and_agenda_management";
  actionId: string;
  purpose: CorpDrawAdmissionPurpose;
  priorityClass: CorpDrawAdmissionPriority;
  remainingAttempts: 0 | 1;
  cardsDrawn: number;
  netDeckConsumption: number;
  netHandDelta: number;
  selfContainedDispositionCount: number;
  clickCost: number;
  projectedHandAfterDraw: number;
  projectedEndTurnOverflow: number;
  knownAgendaCount: number;
  safeDiscardCandidateCount: number;
  remainingDeckCardsBeforeDraw: number;
  mandatoryDrawHorizonAfterDraw: number;
  terminalNeedBeforeMandatoryDraw: boolean;
  possibleMatchpointAfterMandatoryDraw?: true;
  exactCapacityReleaseActionIds: string[];
  boundedCapacityReleaseValue: number;
  disposition:
    | "admitted"
    | "defer_for_capacity_release"
    | "defer_for_current_funding"
    | "blocked_attempt_budget"
    | "blocked_unknown_projection"
    | "blocked_end_turn_overflow"
    | "blocked_cleanup_exposure"
    | "blocked_mandatory_draw_hand_capacity"
    | "blocked_competing_score_or_defense"
    | "blocked_deckout_horizon";
  evidence: string[];
};

export function assessCorpDrawAdmission(params: {
  routeId: string;
  ownerModuleId: CorpDrawAdmissionAssessment["ownerModuleId"];
  actionId: string;
  purpose: CorpDrawAdmissionPurpose;
  priorityClass: CorpDrawAdmissionPriority;
  remainingAttempts: 0 | 1;
  handSize: number;
  maximumHandSize: number;
  currentClicks: number;
  drawProjection:
    | {
        cardsDrawn: number;
        netDeckConsumption: number;
        netHandDelta: number;
        selfContainedDispositionCount: number;
        clickCost: number;
      }
    | undefined;
  capacityReleaseRoutes: readonly CorpDrawCapacityReleaseRoute[];
  parentProvidesExactSameTurnCapacityRelease: boolean;
  consequenceFacts: {
    knownAgendaCount: number;
    safeDiscardCandidateCount: number;
    remainingDeckCardsBeforeDraw: number;
    mandatoryBaseDrawCount?: number | undefined;
    mandatoryGrossDrawCount?: number | undefined;
    terminalNeedBeforeMandatoryDraw: boolean;
  };
  possibleMatchpointAfterMandatoryDraw?: boolean;
  currentFundingHeadActionId?: string;
  punishSearch?: {
    nextMandatoryDrawCount: number | undefined;
    spareNonAgendaCount: number;
    competingActionIds: readonly string[];
  };
}): CorpDrawAdmissionAssessment {
  const projection = params.drawProjection;
  const validProjection =
    projection !== undefined &&
    positiveSafeInteger(projection.cardsDrawn) &&
    Number.isSafeInteger(projection.netDeckConsumption) &&
    Number.isSafeInteger(projection.netHandDelta) &&
    nonNegativeSafeInteger(params.handSize + projection.netHandDelta) &&
    nonNegativeSafeInteger(projection.selfContainedDispositionCount) &&
    positiveSafeInteger(projection.clickCost) &&
    nonNegativeSafeInteger(params.handSize) &&
    nonNegativeSafeInteger(params.maximumHandSize) &&
    nonNegativeSafeInteger(params.currentClicks);
  const cardsDrawn = validProjection ? projection.cardsDrawn : 0;
  const netDeckConsumption = validProjection
    ? projection.netDeckConsumption
    : 0;
  const netHandDelta = validProjection ? projection.netHandDelta : 0;
  const selfContainedDispositionCount = validProjection
    ? projection.selfContainedDispositionCount
    : 0;
  const clickCost = validProjection ? projection.clickCost : 0;
  const projectedHandAfterDraw = validProjection
    ? params.handSize + netHandDelta
    : params.handSize;
  const projectedEndTurnOverflow = validProjection
    ? Math.max(0, projectedHandAfterDraw - params.maximumHandSize)
    : 0;
  const existingEndTurnOverflow = validProjection
    ? Math.max(0, params.handSize - params.maximumHandSize)
    : 0;
  const additionalEndTurnOverflow = Math.max(
    0,
    projectedEndTurnOverflow - existingEndTurnOverflow,
  );
  const consequenceFactsKnown =
    nonNegativeSafeInteger(params.consequenceFacts.knownAgendaCount) &&
    nonNegativeSafeInteger(params.consequenceFacts.safeDiscardCandidateCount) &&
    nonNegativeSafeInteger(
      params.consequenceFacts.remainingDeckCardsBeforeDraw,
    );
  const knownAgendaCount = consequenceFactsKnown
    ? params.consequenceFacts.knownAgendaCount
    : 0;
  const safeDiscardCandidateCount = consequenceFactsKnown
    ? params.consequenceFacts.safeDiscardCandidateCount
    : 0;
  const remainingDeckCardsBeforeDraw = consequenceFactsKnown
    ? params.consequenceFacts.remainingDeckCardsBeforeDraw
    : 0;
  const mandatoryDrawHorizonAfterDraw = consequenceFactsKnown
    ? Math.max(0, remainingDeckCardsBeforeDraw - netDeckConsumption)
    : 0;
  const terminalNeedBeforeMandatoryDraw =
    params.consequenceFacts.terminalNeedBeforeMandatoryDraw === true;
  const cleanupExposureUncovered =
    projectedEndTurnOverflow > safeDiscardCandidateCount;
  const possibleMatchpointAfterMandatoryDraw =
    params.purpose === "agenda_search" &&
    params.possibleMatchpointAfterMandatoryDraw === true;
  const deckoutHorizonUnsafe = corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
    possibleMatchpointAfterMandatoryDraw,
    remainingDeckCardsBeforeDraw,
    netDeckConsumption,
    mandatoryBaseDrawCount: params.consequenceFacts.mandatoryBaseDrawCount,
    mandatoryGrossDrawCount: params.consequenceFacts.mandatoryGrossDrawCount,
    terminalNeedBeforeMandatoryDraw,
  });
  const punishSearch = params.punishSearch;
  const mandatoryCount = punishSearch?.nextMandatoryDrawCount;
  const mandatoryCountKnown =
    mandatoryCount !== undefined && positiveSafeInteger(mandatoryCount);
  const projectedNextStartOverflow = mandatoryCountKnown
    ? Math.max(
        0,
        projectedHandAfterDraw + mandatoryCount - params.maximumHandSize,
      )
    : undefined;
  const exactCapacityReleaseRoutes = validProjection
    ? params.capacityReleaseRoutes
        .filter(
          (route) =>
            capacityReleaseCanSequenceBeforeDraw({
              drawPriorityClass: params.priorityClass,
              drawPurpose: params.purpose,
              drawClickCost: clickCost,
              currentClicks: params.currentClicks,
              projectedEndTurnOverflow,
              parentProvidesExactSameTurnCapacityRelease:
                params.parentProvidesExactSameTurnCapacityRelease,
              route,
            }) &&
            positiveSafeInteger(route.clickCost) &&
            Number.isSafeInteger(route.netHandDelta) &&
            route.netHandDelta < 0 &&
            route.actionId !== params.actionId &&
            params.handSize + route.netHandDelta + netHandDelta <=
              params.maximumHandSize,
        )
        .sort(
          (left, right) =>
            left.netHandDelta - right.netHandDelta ||
            right.withinClassValue - left.withinClassValue ||
            left.actionId.localeCompare(right.actionId),
        )
    : [];
  const boundedCapacityReleaseValue = Math.min(
    120,
    exactCapacityReleaseRoutes.reduce(
      (value, route) =>
        value +
        Math.min(60, Math.max(1, -route.netHandDelta) * 20) +
        Math.min(40, Math.max(0, route.withinClassValue)),
      0,
    ),
  );
  let disposition: CorpDrawAdmissionAssessment["disposition"];
  if (params.remainingAttempts !== 1) {
    disposition = "blocked_attempt_budget";
  } else if (
    !validProjection ||
    !consequenceFactsKnown ||
    clickCost > params.currentClicks
  ) {
    disposition = "blocked_unknown_projection";
  } else if (
    params.currentFundingHeadActionId &&
    ((params.purpose === "score_defense_answer_search" &&
      params.priorityClass === "P4") ||
      (params.purpose === "central_defense_answer_search" &&
        params.priorityClass === "P2"))
  ) {
    disposition = "defer_for_current_funding";
  } else if (
    params.purpose === "punish_component_search" &&
    (!punishSearch || !mandatoryCountKnown)
  ) {
    disposition = "blocked_unknown_projection";
  } else if (punishSearch && punishSearch.competingActionIds.length > 0) {
    disposition = "blocked_competing_score_or_defense";
  } else if (punishSearch && projectedEndTurnOverflow > 0) {
    disposition = "blocked_end_turn_overflow";
  } else if (
    punishSearch &&
    (projectedNextStartOverflow! > 1 ||
      projectedNextStartOverflow! > punishSearch.spareNonAgendaCount)
  ) {
    disposition = "blocked_mandatory_draw_hand_capacity";
  } else if (
    punishSearch &&
    mandatoryDrawHorizonAfterDraw < mandatoryCount! + 1
  ) {
    disposition = "blocked_deckout_horizon";
  } else if (deckoutHorizonUnsafe) {
    disposition = "blocked_deckout_horizon";
  } else if (
    projectedEndTurnOverflow > 0 &&
    exactCapacityReleaseRoutes.length > 0
  ) {
    disposition = "defer_for_capacity_release";
  } else if (
    params.parentProvidesExactSameTurnCapacityRelease &&
    clickCost + 1 <= params.currentClicks
  ) {
    disposition = "admitted";
  } else if (cleanupExposureUncovered) {
    disposition = "blocked_cleanup_exposure";
  } else if (projectedEndTurnOverflow > 0) {
    disposition =
      (params.purpose === "central_defense_answer_search" &&
        existingEndTurnOverflow <= 1 &&
        additionalEndTurnOverflow === 1) ||
      (params.purpose === "agenda_search" &&
        (existingEndTurnOverflow === 0 ||
          (existingEndTurnOverflow === 1 &&
            cardsDrawn === 1 &&
            additionalEndTurnOverflow === 1)) &&
        params.currentClicks > clickCost &&
        knownAgendaCount === 0 &&
        projectedEndTurnOverflow <= params.currentClicks - clickCost + 1)
        ? "admitted"
        : "blocked_end_turn_overflow";
  } else if (
    netHandDelta > 0 &&
    projectedHandAfterDraw >= params.maximumHandSize &&
    exactCapacityReleaseRoutes.length > 0
  ) {
    disposition = "defer_for_capacity_release";
  } else {
    disposition = "admitted";
  }
  return {
    schemaVersion: CORP_DRAW_ADMISSION_SCHEMA_VERSION,
    routeId: params.routeId,
    ownerModuleId: params.ownerModuleId,
    actionId: params.actionId,
    purpose: params.purpose,
    priorityClass: params.priorityClass,
    remainingAttempts: params.remainingAttempts,
    cardsDrawn,
    netDeckConsumption,
    netHandDelta,
    selfContainedDispositionCount,
    clickCost,
    projectedHandAfterDraw,
    projectedEndTurnOverflow,
    knownAgendaCount,
    safeDiscardCandidateCount,
    remainingDeckCardsBeforeDraw,
    mandatoryDrawHorizonAfterDraw,
    terminalNeedBeforeMandatoryDraw,
    ...(possibleMatchpointAfterMandatoryDraw && {
      possibleMatchpointAfterMandatoryDraw,
    }),
    exactCapacityReleaseActionIds: exactCapacityReleaseRoutes.map(
      (route) => route.actionId,
    ),
    boundedCapacityReleaseValue,
    disposition,
    evidence: [
      `corp_draw_parent_purpose:${params.purpose}`,
      `corp_draw_priority_class:${params.priorityClass}`,
      `corp_draw_attempts_remaining:${params.remainingAttempts}`,
      `corp_draw_projection_known:${validProjection}`,
      `corp_draw_cards_drawn:${cardsDrawn}`,
      `corp_draw_net_deck_consumption:${netDeckConsumption}`,
      `corp_draw_net_hand_delta:${netHandDelta}`,
      `corp_draw_self_contained_disposition_count:${selfContainedDispositionCount}`,
      `corp_draw_projected_hand:${projectedHandAfterDraw}`,
      `corp_draw_existing_end_turn_overflow:${existingEndTurnOverflow}`,
      `corp_draw_projected_end_turn_overflow:${projectedEndTurnOverflow}`,
      `corp_draw_additional_end_turn_overflow:${additionalEndTurnOverflow}`,
      `corp_draw_known_agendas:${knownAgendaCount}`,
      `corp_draw_safe_discard_candidates:${safeDiscardCandidateCount}`,
      `corp_draw_remaining_deck_before:${remainingDeckCardsBeforeDraw}`,
      `corp_draw_mandatory_horizon_after:${mandatoryDrawHorizonAfterDraw}`,
      `corp_draw_terminal_need_before_mandatory:${terminalNeedBeforeMandatoryDraw}`,
      ...(possibleMatchpointAfterMandatoryDraw
        ? ["corp_draw_possible_matchpoint_after_mandatory"]
        : []),
      `corp_draw_capacity_release_actions:${
        exactCapacityReleaseRoutes.map((route) => route.actionId).join(",") ||
        "none"
      }`,
      `corp_draw_capacity_release_value:${boundedCapacityReleaseValue}`,
      ...(params.currentFundingHeadActionId
        ? [
            `corp_draw_competing_current_funding:${params.currentFundingHeadActionId}`,
          ]
        : []),
      ...(punishSearch
        ? [
            `corp_punish_next_mandatory_draw_count:${mandatoryCount ?? "unknown"}`,
            `corp_punish_projected_next_start_overflow:${projectedNextStartOverflow ?? "unknown"}`,
            `corp_punish_spare_non_agendas:${punishSearch.spareNonAgendaCount}`,
            `corp_punish_competing_actions:${punishSearch.competingActionIds.join(",") || "none"}`,
          ]
        : []),
      `corp_draw_admission:${disposition}`,
    ],
  };
}

export function corpVoluntaryDrawLeavesUnsafeMandatoryHorizon(params: {
  remainingDeckCardsBeforeDraw: number;
  netDeckConsumption: number;
  mandatoryBaseDrawCount?: number | undefined;
  mandatoryGrossDrawCount?: number | undefined;
  terminalNeedBeforeMandatoryDraw: boolean;
  possibleMatchpointAfterMandatoryDraw?: boolean;
}): boolean {
  // A possible win on the next turn may spend the strategic buffer, never
  // the actual gross mandatory draw. Missing obligations cannot open it.
  const buffer =
    params.possibleMatchpointAfterMandatoryDraw &&
    positiveSafeInteger(params.mandatoryBaseDrawCount) &&
    positiveSafeInteger(params.mandatoryGrossDrawCount)
      ? 0
      : 3;
  return (
    nonNegativeSafeInteger(params.remainingDeckCardsBeforeDraw) &&
    Number.isSafeInteger(params.netDeckConsumption) &&
    params.remainingDeckCardsBeforeDraw - params.netDeckConsumption <
      Math.max(
        buffer,
        params.mandatoryBaseDrawCount ?? 0,
        params.mandatoryGrossDrawCount ?? 0,
      ) &&
    !params.terminalNeedBeforeMandatoryDraw
  );
}

function capacityReleaseCanSequenceBeforeDraw(params: {
  drawPriorityClass: CorpDrawAdmissionPriority;
  drawPurpose: CorpDrawAdmissionPurpose;
  drawClickCost: number;
  currentClicks: number;
  projectedEndTurnOverflow: number;
  parentProvidesExactSameTurnCapacityRelease: boolean;
  route: CorpDrawCapacityReleaseRoute;
}): boolean {
  const {
    drawPriorityClass,
    drawPurpose,
    drawClickCost,
    currentClicks,
    projectedEndTurnOverflow,
    parentProvidesExactSameTurnCapacityRelease,
    route,
  } = params;
  if (route.priorityClass === drawPriorityClass) {
    return route.clickCost + drawClickCost <= currentClicks;
  }
  return (
    drawPriorityClass === "P3" &&
    route.priorityClass === "P4" &&
    route.withinClassValue > 0 &&
    projectedEndTurnOverflow > 0 &&
    drawPurpose === "score_defense_answer_search" &&
    parentProvidesExactSameTurnCapacityRelease &&
    route.clickCost + drawClickCost + 1 <= currentClicks
  );
}

function positiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
