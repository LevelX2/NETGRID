import {
  CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION,
  CORP_ROOT_REZ_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION,
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION,
  type CorpZoneTransitionProjection,
  type LegalAction,
  type RunnerDrawProjection,
  type RunnerRecycleDrawProjection,
} from "@netgrid/shared";
import type {
  ActionEconomyProjection,
  ActionSemanticCandidate,
} from "../action-semantic-candidate-types";
import {
  exactImmediateCreditGainAmount,
  isBasicCreditAction,
} from "./action-effect-classification";
import { corpRestrictedCreditProjection } from "./corp-restricted-credit-projection";
import { corpScoreCreditOutcomeProjection } from "./corp-score-credit-outcome-projection";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { validateRunnerDrawTaxQuote } from "./runner-draw-tax-quote";

export type RootRezCreditOutcomeProjectionStatus =
  | { status: "not_applicable" }
  | { status: "missing"; evidenceCode: string }
  | { status: "malformed"; evidenceCode: string }
  | {
      status: "runner_interruptible";
      grossCreditGain: number;
      rezCredits: number;
      netCreditGain: number;
      evidenceCode: string;
    }
  | {
      status: "nonpositive";
      grossCreditGain: number;
      rezCredits: number;
      netCreditGain: number;
      evidenceCode: string;
    }
  | {
      status: "guaranteed_positive";
      grossCreditGain: number;
      rezCredits: number;
      netCreditGain: number;
      evidenceCode: string;
    };

export type CorpZoneTransitionProjectionStatus =
  | { status: "not_applicable" }
  | { status: "unknown"; evidenceCode: string }
  | { status: "malformed"; evidenceCode: string }
  | { status: "terminal_deckout"; evidenceCode: string }
  | {
      status: "guaranteed";
      projection: CorpZoneTransitionProjection;
      evidenceCode: string;
    };

export function applyActionEconomyProjection(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const economyProjection = actionEconomyProjectionFor(candidate, action);
  return {
    ...candidate,
    ...(economyProjection.restrictedCreditPayout &&
    economyProjection.reliability === "guaranteed"
      ? {
          semanticActionType: "economy.gain_restricted_credit",
          costProfile: {
            ...candidate.costProfile,
            clickCost: economyProjection.clickCost,
            creditCost: economyProjection.creditCost,
            costKnownStatus: "known" as const,
          },
        }
      : {}),
    economyProjection,
    evidence: [
      ...candidate.evidence,
      "AI economy resources projected from side-safe LegalAction facts",
      ...economyProjection.evidence.map((entry) => `economy:${entry}`),
    ],
  };
}

export function actionEconomyProjectionFor(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionEconomyProjection {
  const scoreCredit = corpScoreCreditOutcomeProjection(candidate, action);
  if (scoreCredit) return scoreCredit;
  const restrictedCredit = corpRestrictedCreditProjection(candidate, action);
  if (restrictedCredit) return restrictedCredit;
  const rootRezOutcome = rootRezCreditOutcomeProjectionStatus(
    candidate,
    action,
  );
  const rootRezAction = rootRezOutcome.status !== "not_applicable";
  const rootRezGrossGain =
    rootRezOutcome.status === "guaranteed_positive"
      ? rootRezOutcome.grossCreditGain
      : undefined;
  const payloadGain = rootRezAction
    ? undefined
    : positiveNumber(exactImmediateCreditGainAmount(action));
  const basicActionGain = isBasicCreditAction(action) ? 1 : undefined;
  const grossLiquidCreditGain =
    rootRezGrossGain ?? payloadGain ?? basicActionGain;
  const creditCost = Math.max(0, candidate.costProfile.creditCost ?? 0);
  const orderedResources = validateRunnerDrawTaxQuote(action);
  const netLiquidCreditGain =
    orderedResources?.complete &&
    orderedResources.projectedCreditsGained !== undefined
      ? orderedResources.creditsAfterResourceEffectsAndTaxes -
        orderedResources.creditsBeforeAction
      : (grossLiquidCreditGain ?? 0) - creditCost;
  const clickCost = Math.max(0, candidate.costProfile.clickCost ?? 0);
  const storedCreditsAdded = positiveNumber(
    action.payload?.hostedCreditAddAmount,
  );
  const storedCreditsTaken = positiveNumber(
    action.payload?.hostedCreditTakeAmount,
  );
  const runnerDrawProjection = runnerDrawProjectionFor(action);
  const malformedRunnerDrawProjection =
    action.side === "runner" &&
    runnerDrawProjection === undefined &&
    [
      action.payload?.runnerDrawProjectionSchemaVersion,
      action.payload?.projectedGrossDrawCount,
      action.payload?.projectedPostDrawDispositionCount,
      action.payload?.projectedNetHandDelta,
      action.payload?.visibleDrawTaxSourceCount,
    ].some((field) => field !== undefined);
  const topHeapReturn = runnerTopHeapReturnStatus(candidate, action);
  const handSetAside = runnerHandSetAsideStatus(candidate, action);
  const recycleDraw = runnerRecycleDrawProjectionStatus(candidate, action);
  const recycleProjection =
    recycleDraw.status === "guaranteed" ? recycleDraw.projection : undefined;
  const corpZoneTransition = corpZoneTransitionProjectionStatus(
    candidate,
    action,
  );
  const corpZoneProjection =
    corpZoneTransition.status === "guaranteed"
      ? corpZoneTransition.projection
      : undefined;
  const payloadCardsDrawn =
    recycleProjection?.grossDrawCount ??
    corpZoneProjection?.grossDrawCount ??
    runnerDrawProjection?.projectedGrossDrawCount ??
    firstNonNegativeNumber(action, [
      "drawCardsAmount",
      "drawAmount",
      "drawCount",
    ]);
  const basicActionCardsDrawn =
    runnerDrawProjection === undefined && isBasicDrawAction(action)
      ? 1
      : undefined;
  const cardsDrawn = payloadCardsDrawn ?? basicActionCardsDrawn ?? 0;
  const fromHeap =
    action.side === "runner" &&
    (action.type === "play_event" || action.type === "install_card") &&
    typeof action.payload?.runnerHeapTopPlayGrantSourceId === "string" &&
    typeof action.payload.runnerHeapTopPlayGrantDefinitionId === "number" &&
    action.payload.cardId === action.source;
  const cardsConsumed =
    (fromHeap ? 0 : undefined) ??
    recycleProjection?.sourceConsumption ??
    (handSetAside === "guaranteed" ? 1 : undefined) ??
    corpZoneProjection?.sourceHqConsumptionCount ??
    (action.type === "play_operation" &&
    action.payload?.corpOperationOrigin === "scored_agenda_hosted"
      ? 0
      : undefined) ??
    (action.type === "play_event" ||
    action.type === "play_operation" ||
    (action.type === "install_card" &&
      action.targetRequirements.some(
        (target) =>
          target.kind === "card" &&
          target.side === action.side &&
          target.zoneScope?.length === 1 &&
          target.zoneScope[0] ===
            (action.side === "runner" ? "runner.grip" : "corp.hq"),
      ))
      ? 1
      : 0);
  const netHandDelta =
    recycleProjection?.netHandDelta ??
    corpZoneProjection?.netHqDelta ??
    (runnerDrawProjection
      ? runnerDrawProjection.projectedNetHandDelta - cardsConsumed
      : undefined) ??
    (topHeapReturn === "guaranteed" ? 1 : cardsDrawn - cardsConsumed);
  const drawPileCardsConsumed =
    recycleProjection?.grossDrawCount ??
    corpZoneProjection?.grossDrawCount ??
    (cardsDrawn > 0 ? cardsDrawn : 0);
  const drawPileCardsReplenished = recycleProjection
    ? recycleProjection.gripBefore -
      recycleProjection.sourceConsumption +
      recycleProjection.heapBefore
    : corpZoneProjection
      ? corpZoneProjection.hqCardsRecycledBeforeDrawCount +
        corpZoneProjection.archivesCardsRecycledBeforeDrawCount +
        corpZoneProjection.rdCardsReplenishedAfterDrawCount
      : 0;
  const netDrawPileDelta = drawPileCardsReplenished - drawPileCardsConsumed;
  const source =
    corpZoneTransition.status === "guaranteed" ||
    topHeapReturn === "guaranteed" ||
    handSetAside === "guaranteed" ||
    recycleDraw.status === "guaranteed" ||
    rootRezOutcome.status === "guaranteed_positive" ||
    rootRezOutcome.status === "runner_interruptible" ||
    rootRezOutcome.status === "nonpositive" ||
    payloadGain !== undefined ||
    payloadCardsDrawn !== undefined ||
    storedCreditsAdded !== undefined ||
    storedCreditsTaken !== undefined ||
    (cardsDrawn > 0 && basicActionCardsDrawn === undefined)
      ? "legal_action_payload"
      : basicActionGain !== undefined || basicActionCardsDrawn !== undefined
        ? "basic_action_contract"
        : "unknown";
  const kind =
    grossLiquidCreditGain !== undefined
      ? "immediate_liquid"
      : storedCreditsAdded !== undefined
        ? "stored_credit_build"
        : "non_economy";
  const timing =
    grossLiquidCreditGain !== undefined
      ? "immediate"
      : payloadCardsDrawn !== undefined ||
          cardsDrawn > 0 ||
          topHeapReturn === "guaranteed" ||
          handSetAside === "guaranteed" ||
          recycleDraw.status === "guaranteed"
        ? "immediate"
        : storedCreditsAdded !== undefined
          ? "setup"
          : "unknown";
  const payoutMode =
    action.payload?.hostedCreditTakeMode === "all"
      ? "all_available"
      : storedCreditsTaken !== undefined || grossLiquidCreditGain !== undefined
        ? "fixed"
        : undefined;
  const sourcePool =
    action.payload?.cardImplementationTakesHostedCredits === true
      ? "finite"
      : undefined;
  const maxCurrentTurnUses = exactPositiveInteger(
    action.payload?.cardImplementationAdvancementCounterCost !== undefined
      ? action.payload.cardImplementationAdvancementCashOutMaxUses
      : action.payload?.cardImplementationHostedCreditCashOutMaxUses,
  );
  const evidence = [
    `kind:${kind}`,
    `click_cost:${clickCost}`,
    `credit_cost:${creditCost}`,
    `cards_drawn:${cardsDrawn}`,
    `cards_consumed:${cardsConsumed}`,
    `net_hand_delta:${netHandDelta}`,
    `draw_pile_cards_consumed:${drawPileCardsConsumed}`,
    `draw_pile_cards_replenished:${drawPileCardsReplenished}`,
    `net_draw_pile_delta:${netDrawPileDelta}`,
    `source:${source}`,
    ...(grossLiquidCreditGain !== undefined
      ? [
          `gross_liquid_credit_gain:${grossLiquidCreditGain}`,
          `net_liquid_credit_gain:${netLiquidCreditGain}`,
        ]
      : []),
    ...(storedCreditsAdded !== undefined
      ? [`stored_credits_added:${storedCreditsAdded}`]
      : []),
    ...(storedCreditsTaken !== undefined
      ? [`stored_credits_taken:${storedCreditsTaken}`]
      : []),
    ...(payoutMode !== undefined ? [`payout_mode:${payoutMode}`] : []),
    ...(sourcePool !== undefined ? [`source_pool:${sourcePool}`] : []),
    ...(maxCurrentTurnUses !== undefined
      ? [`max_current_turn_uses:${maxCurrentTurnUses}`]
      : []),
    ...(rootRezAction
      ? [`root_rez_credit_outcome:${rootRezOutcome.status}`]
      : []),
    ...(corpZoneTransition.status !== "not_applicable"
      ? [`corp_zone_transition:${corpZoneTransition.status}`]
      : []),
    ...(topHeapReturn !== "not_applicable"
      ? [`runner_top_heap_return:${topHeapReturn}`]
      : []),
    ...(handSetAside !== "not_applicable"
      ? [`runner_hand_set_aside:${handSetAside}`]
      : []),
    ...(recycleDraw.status !== "not_applicable"
      ? [`runner_recycle_draw:${recycleDraw.status}`]
      : []),
  ];

  const incompleteEconomyFact =
    corpZoneTransition.status === "terminal_deckout" ||
    corpZoneTransition.status === "malformed" ||
    corpZoneTransition.status === "unknown" ||
    topHeapReturn === "malformed" ||
    handSetAside === "malformed" ||
    recycleDraw.status === "malformed" ||
    malformedRunnerDrawProjection ||
    rootRezOutcome.status === "missing" ||
    rootRezOutcome.status === "malformed";
  const reliability = incompleteEconomyFact
    ? ("unknown" as const)
    : rootRezOutcome.status === "runner_interruptible"
      ? ("conditional" as const)
      : source === "legal_action_payload" || source === "basic_action_contract"
        ? ("guaranteed" as const)
        : ("unknown" as const);
  const confidence = incompleteEconomyFact
    ? ("none" as const)
    : source === "legal_action_payload"
      ? ("high" as const)
      : source === "basic_action_contract"
        ? ("medium" as const)
        : ("none" as const);
  if (malformedRunnerDrawProjection)
    evidence.push("runner_draw_projection:malformed");

  return {
    schemaVersion: "action-economy-projection-v1",
    kind,
    timing,
    creditRestriction: "general",
    clickCost,
    creditCost,
    ...(grossLiquidCreditGain !== undefined
      ? {
          grossLiquidCreditGain,
          netLiquidCreditGain,
          ...(action.side === "corp"
            ? { corpStandardCreditGain: grossLiquidCreditGain }
            : {}),
        }
      : {}),
    ...(storedCreditsAdded !== undefined ? { storedCreditsAdded } : {}),
    ...(storedCreditsTaken !== undefined ? { storedCreditsTaken } : {}),
    cardsDrawn,
    cardsConsumed,
    netHandDelta,
    ...(cardsDrawn > 0
      ? {
          ...(corpZoneProjection
            ? {
                postDrawDispositionCount:
                  corpZoneProjection.postDrawDispositionCount,
              }
            : {}),
          drawPileCardsConsumed,
          drawPileCardsReplenished,
          netDrawPileDelta,
        }
      : {}),
    ...(payoutMode !== undefined ? { payoutMode } : {}),
    ...(sourcePool !== undefined ? { sourcePool } : {}),
    ...(maxCurrentTurnUses !== undefined ? { maxCurrentTurnUses } : {}),
    repeatable:
      maxCurrentTurnUses !== undefined
        ? maxCurrentTurnUses > 1
        : isBasicCreditAction(action) || isBasicDrawAction(action)
          ? true
          : "unknown",
    reliability,
    source: incompleteEconomyFact ? "unknown" : source,
    confidence,
    evidence,
  };
}

export function runnerRecycleDrawProjectionStatus(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
):
  | { status: "not_applicable" | "malformed" }
  | { status: "guaranteed"; projection: RunnerRecycleDrawProjection } {
  const p = action.payload;
  const schema = p?.runnerRecycleDrawProjectionSchemaVersion,
    grip = p?.runnerRecycleDrawProjectionGripBefore,
    heap = p?.runnerRecycleDrawProjectionHeapBefore,
    stack = p?.runnerRecycleDrawProjectionStackBefore,
    consumed = p?.runnerRecycleDrawProjectionSourceConsumption,
    gross = p?.runnerRecycleDrawProjectionGrossDrawCount,
    netHand = p?.runnerRecycleDrawProjectionNetHandDelta,
    netStack = p?.runnerRecycleDrawProjectionNetStackDelta;
  if (
    [schema, grip, heap, stack, consumed, gross, netHand, netStack].every(
      (v) => v === undefined,
    )
  )
    return { status: "not_applicable" };
  const source = candidate.sourceCardInstanceId;
  if (
    !p ||
    schema !== RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION ||
    candidate.actorSide !== "runner" ||
    action.side !== "runner" ||
    candidate.actionType !== "play_event" ||
    action.type !== candidate.actionType ||
    candidate.actionId !== action.actionId ||
    candidate.legalActionRef.actionId !== action.actionId ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    typeof source !== "string" ||
    source.length === 0 ||
    action.source !== source ||
    p.cardId !== source ||
    action.abilityRef?.sourceCardInstanceId !== source ||
    p.cardImplementationCapabilityBindingKind !== "card_spec_capability_key" ||
    p.cardImplementationAbilityId !== action.abilityRef.sourceAbilityId ||
    (action.choiceRequirements?.length ?? 0) !== 0 ||
    !isExactPositiveInteger(grip) ||
    !isExactNonNegativeInteger(heap) ||
    !isExactNonNegativeInteger(stack) ||
    consumed !== 1 ||
    !isExactNonNegativeInteger(gross) ||
    !isExactInteger(netHand) ||
    !isExactInteger(netStack) ||
    !Number.isSafeInteger(grip - 1 + heap + stack) ||
    gross > grip - 1 + heap + stack ||
    p.drawCardsAmount !== gross ||
    netHand !== gross - grip ||
    netStack !== grip - 1 + heap - gross
  )
    return { status: "malformed" };
  return {
    status: "guaranteed",
    projection: {
      schemaVersion: RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION,
      gripBefore: grip,
      heapBefore: heap,
      stackBefore: stack,
      sourceConsumption: 1,
      grossDrawCount: gross,
      netHandDelta: netHand,
      netStackDelta: netStack,
    },
  };
}

/** A bound public Grip-to-set-aside transfer consumes the target hand card. */
function runnerHandSetAsideStatus(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): "not_applicable" | "malformed" | "guaranteed" {
  const payload = action.payload;
  if (payload?.delayedInstallAbility !== "set_aside_from_grip")
    return "not_applicable";
  const source = candidate.sourceCardInstanceId;
  const target = payload.targetCardId;
  return candidate.actorSide === "runner" &&
    action.side === "runner" &&
    candidate.actionType === "trigger_ability" &&
    action.type === candidate.actionType &&
    candidate.actionId === action.actionId &&
    candidate.stateVersion === action.expiresAtStateVersion &&
    typeof source === "string" &&
    source.length > 0 &&
    action.source === source &&
    payload.cardId === source &&
    payload.abilityId === "set_aside_from_grip" &&
    payload.abilityFamily === "hosting-counters" &&
    payload.effectKind === "counter_change" &&
    typeof payload.sourceDefinitionId === "number" &&
    (candidate.sourceDefinitionId === undefined ||
      candidate.sourceDefinitionId === payload.sourceDefinitionId) &&
    typeof target === "string" &&
    target.length > 0 &&
    target !== source &&
    typeof payload.targetCardDefinitionId === "number" &&
    payload.targetCardDefinitionId > 0 &&
    action.targetRequirements.some(
      (requirement) =>
        requirement.kind === "card" &&
        requirement.side === "runner" &&
        requirement.zoneScope?.length === 1 &&
        requirement.zoneScope[0] === "runner.grip" &&
        requirement.visibility === "known_to_actor",
    ) &&
    (action.choiceRequirements?.length ?? 0) === 0
    ? "guaranteed"
    : "malformed";
}

/** The Engine binds this public one-card transfer before offering the action. */
function runnerTopHeapReturnStatus(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): "not_applicable" | "malformed" | "guaranteed" {
  const payload = action.payload;
  if (payload?.cardImplementationEffectKind !== "move_top_trash_to_grip")
    return "not_applicable";
  const source = candidate.sourceCardInstanceId;
  const target = payload.targetCardId;
  const topTarget = payload.cardImplementationTopTrashTargetId;
  return candidate.actorSide === "runner" &&
    action.side === "runner" &&
    candidate.actionType === "activated_card_ability" &&
    action.type === candidate.actionType &&
    candidate.actionId === action.actionId &&
    candidate.stateVersion === action.expiresAtStateVersion &&
    typeof source === "string" &&
    source.length > 0 &&
    action.source === source &&
    payload.cardId === source &&
    action.abilityRef?.sourceCardInstanceId === source &&
    payload.cardImplementationCapabilityBindingKind ===
      "card_spec_capability_key" &&
    typeof payload.cardImplementationAbilityId === "number" &&
    payload.cardImplementationAbilityId === action.abilityRef.sourceAbilityId &&
    typeof target === "string" &&
    target.length > 0 &&
    target !== source &&
    (topTarget === undefined || topTarget === target) &&
    (action.choiceRequirements?.length ?? 0) === 0
    ? "guaranteed"
    : "malformed";
}

export function corpZoneTransitionProjectionStatus(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpZoneTransitionProjectionStatus {
  const result = corpActionZoneTransitionProjectionStatus(action);
  if (result.status === "not_applicable") {
    const definition =
      candidate.sourceDefinitionId !== undefined
        ? planningCardByDefinitionId(candidate.sourceDefinitionId)
        : undefined;
    const plainDraw =
      action.type === "play_operation" &&
      definition?.engine.abilities?.some(
        (a) =>
          a.kind === "on_play" &&
          (a.costs === "printed" || a.costs.kind === "printed") &&
          a.effects.length > 0 &&
          a.effects.every(
            (e) =>
              e.kind === "draw_cards" &&
              ["corp", "controller"].includes(e.recipient),
          ),
      );
    return plainDraw
      ? {
          status: "malformed",
          evidenceCode: "corp_zone_transition_projection_malformed_or_stale",
        }
      : result;
  }
  if (
    candidate.sourceCardInstanceId !== action.source ||
    candidate.actionId !== action.actionId ||
    candidate.legalActionRef.actionId !== action.actionId ||
    (candidate.stateVersion !== undefined &&
      candidate.stateVersion !== action.expiresAtStateVersion) ||
    (candidate.sourceDefinitionId !== undefined &&
      candidate.sourceDefinitionId !==
        (result.status === "unknown"
          ? action.corpActivatedDrawQuote?.sourceDefinitionId
          : action.payload?.corpZoneTransitionProjectionSourceDefinitionId))
  )
    return {
      status: "malformed",
      evidenceCode: "corp_zone_transition_projection_malformed_or_stale",
    };
  return result;
}

/** Same Engine fact validation for callers that have no semantic candidate. */
export function corpActionZoneTransitionProjectionStatus(
  action: LegalAction,
): CorpZoneTransitionProjectionStatus {
  if (action.corpActivatedDrawQuote?.complete === false)
    return {
      status: "unknown",
      evidenceCode: "corp_activated_draw_cost_response_required",
    };
  const payload = action.payload;
  const fields = [
    payload?.corpZoneTransitionProjectionSchemaVersion,
    payload?.corpZoneTransitionProjectionComplete,
    payload?.corpZoneTransitionProjectionSourceCardInstanceId,
    payload?.corpZoneTransitionProjectionSourceDefinitionId,
    payload?.corpZoneTransitionProjectionStateVersion,
    payload?.corpZoneTransitionProjectionTimingPoint,
    payload?.corpZoneTransitionProjectionActionId,
    payload?.corpZoneTransitionProjectionKind,
    payload?.corpZoneTransitionProjectionResolution,
    payload?.corpZoneTransitionProjectionGrossDrawCount,
    payload?.corpZoneTransitionProjectionSourceHqConsumptionCount,
    payload?.corpZoneTransitionProjectionPostDrawDispositionCount,
    payload?.corpZoneTransitionProjectionHqCardsRecycledBeforeDrawCount,
    payload?.corpZoneTransitionProjectionArchivesCardsRecycledBeforeDrawCount,
    payload?.corpZoneTransitionProjectionRdCardsReplenishedAfterDrawCount,
    payload?.corpZoneTransitionProjectionNetHqDelta,
    payload?.corpZoneTransitionProjectionNetRdDelta,
    payload?.corpZoneTransitionProjectionNetRdConsumption,
    payload?.corpZoneTransitionProjectionVisibleDrawReplacementSourceCount,
    payload?.corpZoneTransitionProjectionMandatoryBaseDrawCountAfter,
    payload?.corpZoneTransitionProjectionMandatoryGrossDrawCountAfter,
    payload?.corpZoneTransitionProjectionMandatoryVirusDrawCountAfter,
  ];
  if (fields.every((value) => value === undefined)) {
    if (action.corpActivatedDrawQuote)
      return {
        status: "malformed",
        evidenceCode: "corp_activated_draw_zone_projection_missing",
      };
    return { status: "not_applicable" };
  }
  const grossDrawCount = payload?.corpZoneTransitionProjectionGrossDrawCount;
  const sourceHqConsumptionCount =
    payload?.corpZoneTransitionProjectionSourceHqConsumptionCount;
  const postDrawDispositionCount =
    payload?.corpZoneTransitionProjectionPostDrawDispositionCount;
  const hqCardsRecycledBeforeDrawCount =
    payload?.corpZoneTransitionProjectionHqCardsRecycledBeforeDrawCount;
  const archivesCardsRecycledBeforeDrawCount =
    payload?.corpZoneTransitionProjectionArchivesCardsRecycledBeforeDrawCount;
  const rdCardsReplenishedAfterDrawCount =
    payload?.corpZoneTransitionProjectionRdCardsReplenishedAfterDrawCount;
  const netHqDelta = payload?.corpZoneTransitionProjectionNetHqDelta;
  const netRdDelta = payload?.corpZoneTransitionProjectionNetRdDelta;
  const netRdConsumption =
    payload?.corpZoneTransitionProjectionNetRdConsumption;
  const visibleDrawReplacementSourceCount =
    payload?.corpZoneTransitionProjectionVisibleDrawReplacementSourceCount;
  const mandatoryBaseDrawCountAfter =
    payload?.corpZoneTransitionProjectionMandatoryBaseDrawCountAfter;
  const mandatoryGrossDrawCountAfter =
    payload?.corpZoneTransitionProjectionMandatoryGrossDrawCountAfter;
  const mandatoryVirusDrawCountAfter =
    payload?.corpZoneTransitionProjectionMandatoryVirusDrawCountAfter;
  const sourceCardInstanceId =
    payload?.corpZoneTransitionProjectionSourceCardInstanceId;
  const sourceDefinitionId =
    payload?.corpZoneTransitionProjectionSourceDefinitionId;
  const stateVersion = payload?.corpZoneTransitionProjectionStateVersion;
  const timingPoint = payload?.corpZoneTransitionProjectionTimingPoint;
  const actionId = payload?.corpZoneTransitionProjectionActionId;
  const kind = payload?.corpZoneTransitionProjectionKind;
  const resolution = payload?.corpZoneTransitionProjectionResolution;
  const validKind =
    kind === "draw_cards" ||
    kind === "draw_then_shuffle_one_hq_into_rd" ||
    kind === "draw_then_bottom_one_hq_into_rd" ||
    kind === "purge_location_then_draw" ||
    kind === "shuffle_hq_archives_into_rd_then_draw" ||
    kind === "shuffle_hq_into_rd_then_draw_same_count";
  const structurallyValid =
    payload?.corpZoneTransitionProjectionSchemaVersion ===
      CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION &&
    typeof payload.corpZoneTransitionProjectionComplete === "boolean" &&
    typeof sourceCardInstanceId === "string" &&
    sourceCardInstanceId === action.source &&
    typeof sourceDefinitionId === "number" &&
    stateVersion === action.expiresAtStateVersion &&
    timingPoint === action.timingPoint &&
    actionId === action.actionId &&
    validKind &&
    (resolution === "guaranteed" ||
      resolution === "corp_deckout_before_completion") &&
    isExactNonNegativeInteger(grossDrawCount) &&
    (kind === "draw_cards" || grossDrawCount > 0) &&
    isExactNonNegativeInteger(sourceHqConsumptionCount) &&
    isExactNonNegativeInteger(postDrawDispositionCount) &&
    isExactNonNegativeInteger(hqCardsRecycledBeforeDrawCount) &&
    isExactNonNegativeInteger(archivesCardsRecycledBeforeDrawCount) &&
    isExactNonNegativeInteger(rdCardsReplenishedAfterDrawCount) &&
    isExactInteger(netHqDelta) &&
    isExactInteger(netRdDelta) &&
    isExactNonNegativeInteger(netRdConsumption) &&
    isExactNonNegativeInteger(visibleDrawReplacementSourceCount) &&
    isExactPositiveInteger(mandatoryBaseDrawCountAfter) &&
    isExactPositiveInteger(mandatoryGrossDrawCountAfter) &&
    mandatoryGrossDrawCountAfter >= mandatoryBaseDrawCountAfter &&
    isExactNonNegativeInteger(mandatoryVirusDrawCountAfter) &&
    mandatoryVirusDrawCountAfter < mandatoryBaseDrawCountAfter &&
    netHqDelta ===
      grossDrawCount -
        sourceHqConsumptionCount -
        postDrawDispositionCount -
        hqCardsRecycledBeforeDrawCount &&
    netRdDelta ===
      hqCardsRecycledBeforeDrawCount +
        archivesCardsRecycledBeforeDrawCount +
        rdCardsReplenishedAfterDrawCount -
        grossDrawCount &&
    netRdConsumption === Math.max(0, -netRdDelta);
  if (!structurallyValid) {
    return {
      status: "malformed",
      evidenceCode: "corp_zone_transition_projection_malformed_or_stale",
    };
  }
  if (
    payload.corpZoneTransitionProjectionComplete !== true ||
    resolution !== "guaranteed"
  ) {
    return {
      status: "terminal_deckout",
      evidenceCode: "corp_zone_transition_projection_deckout_before_completion",
    };
  }
  return {
    status: "guaranteed",
    projection: {
      schemaVersion: CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION,
      complete: true,
      sourceCardInstanceId: sourceCardInstanceId!,
      sourceDefinitionId: sourceDefinitionId!,
      stateVersion: stateVersion!,
      timingPoint: timingPoint!,
      actionId: actionId!,
      kind,
      resolution,
      grossDrawCount,
      sourceHqConsumptionCount,
      postDrawDispositionCount,
      hqCardsRecycledBeforeDrawCount,
      archivesCardsRecycledBeforeDrawCount,
      rdCardsReplenishedAfterDrawCount,
      netHqDelta,
      netRdDelta,
      netRdConsumption,
      visibleDrawReplacementSourceCount,
      mandatoryBaseDrawCountAfter,
      mandatoryGrossDrawCountAfter,
      mandatoryVirusDrawCountAfter,
    },
    evidenceCode: "corp_zone_transition_projection_engine_certified",
  };
}

/**
 * Returns the exact liquid-credit payout quoted by a currently legal bank
 * cash-out action. The stored pool is deliberately not a substitute: it may
 * require several clicks to convert.
 */
export function exactBankCashOutPayout(
  action: LegalAction,
): number | undefined {
  if (action.payload?.cardImplementationTakesHostedCredits !== true) {
    return undefined;
  }
  return (
    positiveNumber(action.payload.gainCreditsAmount) ??
    positiveNumber(action.payload.hostedCreditTakeAmount)
  );
}

export function exactBankCashOutTakeAmount(
  action: LegalAction,
): number | undefined {
  if (action.payload?.cardImplementationTakesHostedCredits !== true) {
    return undefined;
  }
  return positiveNumber(action.payload.hostedCreditTakeAmount);
}

export function runnerDrawProjectionFor(
  action: LegalAction,
): RunnerDrawProjection | undefined {
  const payload = action.payload;
  if (
    action.side !== "runner" ||
    payload?.runnerDrawProjectionSchemaVersion !==
      RUNNER_DRAW_PROJECTION_SCHEMA_VERSION
  )
    return undefined;
  const projectedGrossDrawCount = payload.projectedGrossDrawCount;
  const projectedPostDrawDispositionCount =
    payload.projectedPostDrawDispositionCount;
  const projectedNetHandDelta = payload.projectedNetHandDelta;
  const visibleDrawTaxSourceCount = payload.visibleDrawTaxSourceCount;
  if (
    !isExactNonNegativeInteger(projectedGrossDrawCount) ||
    !isExactNonNegativeInteger(projectedPostDrawDispositionCount) ||
    typeof projectedNetHandDelta !== "number" ||
    !Number.isSafeInteger(projectedNetHandDelta) ||
    !isExactNonNegativeInteger(visibleDrawTaxSourceCount) ||
    projectedNetHandDelta !==
      projectedGrossDrawCount - projectedPostDrawDispositionCount
  )
    return undefined;
  return {
    schemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
    projectedGrossDrawCount,
    projectedPostDrawDispositionCount,
    projectedNetHandDelta,
    visibleDrawTaxSourceCount,
  };
}

export function rootRezCreditOutcomeProjectionStatus(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): RootRezCreditOutcomeProjectionStatus {
  if (
    action.type !== "rez_card" ||
    typeof action.payload?.cardId !== "string" ||
    typeof action.payload.serverId !== "string"
  ) {
    return { status: "not_applicable" };
  }
  const payload = action.payload;
  const quoteFields = [
    payload.rootRezCreditOutcomeQuoteSchemaVersion,
    payload.rootRezCreditOutcomeQuoteComplete,
    payload.rootRezCreditOutcomeQuoteSourceCardInstanceId,
    payload.rootRezCreditOutcomeQuoteTargetServerId,
    payload.rootRezCreditOutcomeQuoteStateVersion,
    payload.rootRezCreditOutcomeQuoteTimingPoint,
    payload.rootRezCreditOutcomeQuoteActionId,
    payload.rootRezCreditOutcomeQuoteResolution,
    payload.rootRezCreditOutcomeQuoteGrossCreditGain,
    payload.rootRezCreditOutcomeQuoteRezCredits,
    payload.rootRezCreditOutcomeQuoteNetCreditGain,
  ];
  if (quoteFields.every((value) => value === undefined)) {
    return {
      status: "missing",
      evidenceCode: "corp_root_rez_credit_outcome_quote_missing",
    };
  }

  const sourceCardInstanceId =
    payload.rootRezCreditOutcomeQuoteSourceCardInstanceId;
  const targetServerId = payload.rootRezCreditOutcomeQuoteTargetServerId;
  const stateVersion = payload.rootRezCreditOutcomeQuoteStateVersion;
  const grossCreditGain = payload.rootRezCreditOutcomeQuoteGrossCreditGain;
  const rezCredits = payload.rootRezCreditOutcomeQuoteRezCredits;
  const netCreditGain = payload.rootRezCreditOutcomeQuoteNetCreditGain;
  const listedRezCredits = exactListedCreditCost(action);
  const validTargetServer =
    targetServerId === "hq" ||
    targetServerId === "rd" ||
    targetServerId === "archives" ||
    (typeof targetServerId === "string" &&
      /^r[1-9][0-9]*$/.test(targetServerId));
  const exactCandidateStateVersion =
    candidate.stateVersion === undefined ||
    candidate.stateVersion === stateVersion;
  const exactCandidateCost =
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.creditCost === rezCredits;
  const completeAndBound =
    payload.rootRezCreditOutcomeQuoteSchemaVersion ===
      CORP_ROOT_REZ_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION &&
    payload.rootRezCreditOutcomeQuoteComplete === true &&
    typeof sourceCardInstanceId === "string" &&
    sourceCardInstanceId === action.source &&
    sourceCardInstanceId === payload.cardId &&
    sourceCardInstanceId === candidate.sourceCardInstanceId &&
    validTargetServer &&
    targetServerId === payload.serverId &&
    isExactNonNegativeInteger(stateVersion) &&
    stateVersion === action.expiresAtStateVersion &&
    exactCandidateStateVersion &&
    payload.rootRezCreditOutcomeQuoteTimingPoint === action.timingPoint &&
    payload.rootRezCreditOutcomeQuoteActionId === action.actionId &&
    payload.rootRezCreditOutcomeQuoteActionId === candidate.actionId &&
    candidate.legalActionRef.actionId === action.actionId &&
    (payload.rootRezCreditOutcomeQuoteResolution === "guaranteed" ||
      payload.rootRezCreditOutcomeQuoteResolution === "runner_interruptible") &&
    isExactPositiveInteger(grossCreditGain) &&
    isExactNonNegativeInteger(rezCredits) &&
    isExactInteger(netCreditGain) &&
    netCreditGain === grossCreditGain - rezCredits &&
    listedRezCredits === rezCredits &&
    exactCandidateCost;
  if (!completeAndBound) {
    return {
      status: "malformed",
      evidenceCode: "corp_root_rez_credit_outcome_quote_malformed_or_stale",
    };
  }
  if (payload.rootRezCreditOutcomeQuoteResolution === "runner_interruptible") {
    return {
      status: "runner_interruptible",
      grossCreditGain,
      rezCredits,
      netCreditGain,
      evidenceCode: "corp_root_rez_credit_outcome_runner_interruptible",
    };
  }
  if (netCreditGain <= 0) {
    return {
      status: "nonpositive",
      grossCreditGain,
      rezCredits,
      netCreditGain,
      evidenceCode: "corp_root_rez_credit_outcome_not_positive",
    };
  }
  return {
    status: "guaranteed_positive",
    grossCreditGain,
    rezCredits,
    netCreditGain,
    evidenceCode: "corp_root_rez_credit_outcome_engine_certified",
  };
}

function exactListedCreditCost(action: LegalAction): number | undefined {
  let total = 0;
  for (const cost of action.costs) {
    const credits = cost.credits ?? 0;
    if (!isExactNonNegativeInteger(credits)) return undefined;
    total += credits;
    if (!Number.isSafeInteger(total)) return undefined;
  }
  return total;
}

function firstNonNegativeNumber(
  action: LegalAction,
  keys: readonly string[],
): number | undefined {
  for (const key of keys) {
    const value = action.payload?.[key];
    if (isExactNonNegativeInteger(value)) return value;
  }
  return undefined;
}

function isBasicDrawAction(action: LegalAction): boolean {
  return action.type === "draw_card" && action.source === "basic_action";
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function exactPositiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

function isExactInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function isExactNonNegativeInteger(value: unknown): value is number {
  return isExactInteger(value) && value >= 0;
}

function isExactPositiveInteger(value: unknown): value is number {
  return isExactInteger(value) && value > 0;
}
