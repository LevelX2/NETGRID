import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import { projectedDrawAmount } from "../../ability-engine/corp-installed-draw-condition";
import { corpOperationOrigin } from "../../mechanics/corp-operation-origin";
import {
  CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION,
  type CardDefinitionId,
  type CardInstanceId,
  type CorpZoneTransitionProjection,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { corpDrawCounts } from "./corp-draw-counts";
import { printedCostOnPlayImplementation } from "../../ability-engine/card-implementation-runtime-shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cloneGameStateForAction } from "../apply-action-state";
import { spendClicks, spendCredits } from "../state/economy-mutation";

/** Ordinary printed-cost draw operations share the existing zone/draw quote. */
export function quoteCorpDrawOperationZoneTransition(
  state: GameState,
  action: LegalAction,
): CorpZoneTransitionProjection | undefined {
  if (action.side !== "corp" || action.type !== "play_operation") return;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  const ability = definition && printedCostOnPlayImplementation(definition);
  if (!ability?.effects.length) return;
  const draws: number[] = [];
  for (const effect of ability.effects) {
    if (
      effect.kind !== "draw_cards" ||
      !["corp", "controller"].includes(effect.recipient)
    )
      return;
    const amount = projectedDrawAmount(state, "corp", effect);
    if (amount > 0) draws.push(amount);
  }
  if (
    !source ||
    !corpOperationOrigin(state, source.instanceId) ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => k !== "clicks" && k !== "credits"),
    )
  )
    throw Error("corp_draw_operation_quote_unbound");
  const projected = cloneGameStateForAction(state);
  spendCredits(
    projected,
    "corp",
    actionCreditCost(action),
  );
  spendClicks(
    projected,
    "corp",
    actionClickCost(action),
  );
  // Each executed draw can trigger a distinct replacement. A skipped
  // conditional draw triggers none. The mandatory draw is a separate packet.
  const counts = corpDrawCounts(
    projected,
    draws.reduce((sum, n) => sum + n, 0),
  );
  const additionalPackets = Math.max(0, draws.length - 1);
  const returnedBetweenDraws =
    additionalPackets * counts.replacement.postDrawDispositionCount;
  counts.grossDrawCount +=
    additionalPackets * counts.replacement.extraDrawCount;
  counts.replacement.postDrawDispositionCount += returnedBetweenDraws;
  return bindCorpOperationDrawZoneTransition({
    state,
    action,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    kind: "draw_cards",
    returnedBetweenDraws,
    rdCountBeforeDraw: projected.corp.rd.length,
    drawCounts: counts,
  });
}

export function quoteCorporateShuffleZoneTransition(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  baseDrawCount: number,
): CorpZoneTransitionProjection {
  return quoteCorpOperationDrawZoneTransition(
    state,
    action,
    sourceCardInstanceId,
    sourceDefinitionId,
    baseDrawCount,
    "draw_then_shuffle_one_hq_into_rd",
    state,
  );
}

type CorpOperationDrawKind =
  | "draw_cards"
  | "draw_then_shuffle_one_hq_into_rd"
  | "draw_then_bottom_one_hq_into_rd"
  | "purge_location_then_draw";

export function quoteCorpOperationDrawZoneTransition(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  baseDrawCount: number,
  kind: CorpOperationDrawKind,
  stateBeforeDraw: GameState,
): CorpZoneTransitionProjection {
  return bindCorpOperationDrawZoneTransition({
    state,
    action,
    sourceCardInstanceId,
    sourceDefinitionId,
    kind,
    rdCountBeforeDraw: stateBeforeDraw.corp.rd.length,
    drawCounts: corpDrawCounts(stateBeforeDraw, baseDrawCount),
  });
}

/** Bind reusable count-only facts to the current source, mode and action. */
export function bindCorpOperationDrawZoneTransition({
  state,
  action,
  sourceCardInstanceId,
  sourceDefinitionId,
  kind,
  rdCountBeforeDraw,
  returnedBetweenDraws = 0,
  drawCounts,
}: {
  state: GameState;
  action: LegalAction;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  kind: CorpOperationDrawKind;
  rdCountBeforeDraw: number;
  returnedBetweenDraws?: number;
  drawCounts: ReturnType<typeof corpDrawCounts>;
}): CorpZoneTransitionProjection {
  const { replacement, mandatory, grossDrawCount, mandatoryGrossDrawCount } =
    drawCounts;
  const complete = rdCountBeforeDraw + returnedBetweenDraws >= grossDrawCount;
  const sourceHqConsumptionCount = state.corp.hq.includes(sourceCardInstanceId)
    ? 1
    : 0;
  const postDrawDispositionCount =
    replacement.postDrawDispositionCount +
    (kind === "purge_location_then_draw" || kind === "draw_cards" ? 0 : 1);
  const rdCardsReplenishedAfterDrawCount = postDrawDispositionCount;
  const netHqDelta =
    grossDrawCount - sourceHqConsumptionCount - postDrawDispositionCount;
  const netRdDelta = rdCardsReplenishedAfterDrawCount - grossDrawCount;
  return {
    schemaVersion: CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION,
    complete,
    sourceCardInstanceId,
    sourceDefinitionId,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    actionId: action.actionId,
    kind,
    resolution: complete ? "guaranteed" : "corp_deckout_before_completion",
    grossDrawCount,
    sourceHqConsumptionCount,
    postDrawDispositionCount,
    hqCardsRecycledBeforeDrawCount: 0,
    archivesCardsRecycledBeforeDrawCount: 0,
    rdCardsReplenishedAfterDrawCount,
    netHqDelta,
    netRdDelta,
    netRdConsumption: Math.max(0, -netRdDelta),
    visibleDrawReplacementSourceCount: replacement.sourceCount,
    mandatoryBaseDrawCountAfter: mandatory.baseCount,
    mandatoryGrossDrawCountAfter: mandatoryGrossDrawCount,
    mandatoryVirusDrawCountAfter: mandatory.virusDrawCount,
  };
}

export function quoteHqArchivesShuffleDrawZoneTransition(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  baseDrawCount: number,
): CorpZoneTransitionProjection {
  return quoteRecycledCorpZonesThenDraw({
    state,
    action,
    sourceCardInstanceId,
    sourceDefinitionId,
    kind: "shuffle_hq_archives_into_rd_then_draw",
    baseDrawCount,
    hqCardsRecycledBeforeDrawCount: state.corp.hq.length,
    archivesCardsRecycledBeforeDrawCount: state.corp.archives.length,
  });
}

export function quoteHqShuffleRedrawZoneTransition(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
): CorpZoneTransitionProjection {
  return quoteRecycledCorpZonesThenDraw({
    state,
    action,
    sourceCardInstanceId,
    sourceDefinitionId,
    kind: "shuffle_hq_into_rd_then_draw_same_count",
    baseDrawCount: state.corp.hq.length,
    hqCardsRecycledBeforeDrawCount: state.corp.hq.length,
    archivesCardsRecycledBeforeDrawCount: 0,
  });
}

function quoteRecycledCorpZonesThenDraw(params: {
  state: GameState;
  action: LegalAction;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  kind:
    | "shuffle_hq_archives_into_rd_then_draw"
    | "shuffle_hq_into_rd_then_draw_same_count";
  baseDrawCount: number;
  hqCardsRecycledBeforeDrawCount: number;
  archivesCardsRecycledBeforeDrawCount: number;
}): CorpZoneTransitionProjection {
  const { replacement, mandatory, grossDrawCount, mandatoryGrossDrawCount } =
    corpDrawCounts(params.state, params.baseDrawCount);
  const postDrawDispositionCount = replacement.postDrawDispositionCount;
  const availableBeforeDraw =
    params.state.corp.rd.length +
    params.hqCardsRecycledBeforeDrawCount +
    params.archivesCardsRecycledBeforeDrawCount;
  const complete = availableBeforeDraw >= grossDrawCount;
  const rdCardsReplenishedAfterDrawCount = postDrawDispositionCount;
  const netHqDelta =
    grossDrawCount -
    postDrawDispositionCount -
    params.hqCardsRecycledBeforeDrawCount;
  const netRdDelta =
    params.hqCardsRecycledBeforeDrawCount +
    params.archivesCardsRecycledBeforeDrawCount +
    rdCardsReplenishedAfterDrawCount -
    grossDrawCount;
  return {
    schemaVersion: CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION,
    complete,
    sourceCardInstanceId: params.sourceCardInstanceId,
    sourceDefinitionId: params.sourceDefinitionId,
    stateVersion: params.action.expiresAtStateVersion,
    timingPoint: params.action.timingPoint,
    actionId: params.action.actionId,
    kind: params.kind,
    resolution: complete ? "guaranteed" : "corp_deckout_before_completion",
    grossDrawCount,
    sourceHqConsumptionCount: 0,
    postDrawDispositionCount,
    hqCardsRecycledBeforeDrawCount: params.hqCardsRecycledBeforeDrawCount,
    archivesCardsRecycledBeforeDrawCount:
      params.archivesCardsRecycledBeforeDrawCount,
    rdCardsReplenishedAfterDrawCount,
    netHqDelta,
    netRdDelta,
    netRdConsumption: Math.max(0, -netRdDelta),
    visibleDrawReplacementSourceCount: replacement.sourceCount,
    mandatoryBaseDrawCountAfter: mandatory.baseCount,
    mandatoryGrossDrawCountAfter: mandatoryGrossDrawCount,
    mandatoryVirusDrawCountAfter: mandatory.virusDrawCount,
  };
}

export function corpZoneTransitionProjectionPayload(
  quote: CorpZoneTransitionProjection,
): NonNullable<LegalAction["payload"]> {
  return {
    corpZoneTransitionProjectionSchemaVersion: quote.schemaVersion,
    corpZoneTransitionProjectionComplete: quote.complete,
    corpZoneTransitionProjectionSourceCardInstanceId:
      quote.sourceCardInstanceId,
    corpZoneTransitionProjectionSourceDefinitionId: quote.sourceDefinitionId,
    corpZoneTransitionProjectionStateVersion: quote.stateVersion,
    corpZoneTransitionProjectionTimingPoint: quote.timingPoint,
    corpZoneTransitionProjectionActionId: quote.actionId,
    corpZoneTransitionProjectionKind: quote.kind,
    corpZoneTransitionProjectionResolution: quote.resolution,
    corpZoneTransitionProjectionGrossDrawCount: quote.grossDrawCount,
    corpZoneTransitionProjectionSourceHqConsumptionCount:
      quote.sourceHqConsumptionCount,
    corpZoneTransitionProjectionPostDrawDispositionCount:
      quote.postDrawDispositionCount,
    corpZoneTransitionProjectionHqCardsRecycledBeforeDrawCount:
      quote.hqCardsRecycledBeforeDrawCount,
    corpZoneTransitionProjectionArchivesCardsRecycledBeforeDrawCount:
      quote.archivesCardsRecycledBeforeDrawCount,
    corpZoneTransitionProjectionRdCardsReplenishedAfterDrawCount:
      quote.rdCardsReplenishedAfterDrawCount,
    corpZoneTransitionProjectionNetHqDelta: quote.netHqDelta,
    corpZoneTransitionProjectionNetRdDelta: quote.netRdDelta,
    corpZoneTransitionProjectionNetRdConsumption: quote.netRdConsumption,
    corpZoneTransitionProjectionVisibleDrawReplacementSourceCount:
      quote.visibleDrawReplacementSourceCount,
    corpZoneTransitionProjectionMandatoryBaseDrawCountAfter:
      quote.mandatoryBaseDrawCountAfter,
    corpZoneTransitionProjectionMandatoryGrossDrawCountAfter:
      quote.mandatoryGrossDrawCountAfter,
    corpZoneTransitionProjectionMandatoryVirusDrawCountAfter:
      quote.mandatoryVirusDrawCountAfter,
  };
}
