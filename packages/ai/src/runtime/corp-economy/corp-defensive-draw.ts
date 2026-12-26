import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { conditionalBreakerStrengthModifier } from "../../actions/conditional-breaker-strength-facts";
import { corpZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import { basicCorpPoolGain, corpBasicCreditOffers } from "../corp-basic-credit-facts";
import { buildCorpIceDensityProfile } from "./corp-ice-density";
import { corpScoreDefenseEffectSuitableIceDensity } from "./corp-score-defense-draw-density";
import type { CorpFundedRemoteAccessRiskNeed } from "../corp-funded-score-protection";
import type { CorpCentralDefenseAllocation } from "../../corp/defense/corp-central-defense-allocation";
import { knownCorpRdDefinitionCounts } from "../../corp/defense/corp-central-defense-facts-adapter";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import {
  minimumCorpIceInstallCredits,
  quoteAgendaDefinitionSelfStealCreditCost,
} from "@netgrid/engine";
import { assessBestFundedCorpScoreProtection } from "../corp-funded-score-protection";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../corp-draw-admission";
import { hasSingleStoredRezPayment, type CorpRestrictedRezPreparation } from "../corp-restricted-credit-reserve";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  type CorpScoreProtectionIceInput,
} from "../corp-score-protection-assessment";

const CORP_MISSING_CONCRETE_DEFENSE_DRAW_VALUE = 250;
const CORP_FULL_ACCESS_PROBABILITY = { numerator: 1, denominator: 1 } as const;

export type CorpOptionalDrawCapacity = {
  eligible: boolean;
  handCount: number;
  maxHandSize: number;
  projectedDrawCount: number;
  freeSlotsBefore: number;
  freeSlotsAfter: number;
};

export type CorpMissingConcreteDefenseDrawNeed = {
  serverId: "hq" | "rd";
  planValue: number;
  remainingActionCapacity: number;
  urgent: boolean;
  centralPressure: "material" | "acute" | "terminal";
  cleanupReplacementDraw?: boolean;
  evidence: string[];
};

export type CorpCentralDefenseDirectInstallRouteState =
  | Readonly<{
      knowledge: "known";
      disposition: "effect_capable" | "effect_missing";
    }>
  | Readonly<{
      knowledge: "unknown";
    }>;

export type CorpScoreDefenseDirectInstallRouteState =
  | Readonly<{
      knowledge: "known";
      disposition: "productive" | "effect_missing" | "funding_only";
    }>
  | Readonly<{
      knowledge: "unknown";
    }>;

export type CorpScoreDefenseDrawActionProjection =
  | Readonly<{
      knowledge: "known";
      actionId: string;
      observedAtStateVersion: number;
      clickCost: number;
      cardsDrawn: number;
      netHandDelta: number;
    }>
  | Readonly<{
      knowledge: "unknown";
    }>;

export type CorpScoreDefenseDrawAttemptState = Readonly<{
  residentAttemptedThisTurn: boolean;
  eventTailAttemptedThisTurn: boolean;
}>;

export type CorpScoreDefenseDrawNeed = Readonly<{
  needId: string;
  parentProjectId: string;
  serverId: string;
  cleanupReplacementDraw: boolean;
  evidence: readonly string[];
}>;

export type CorpMissingConcreteScoreDefenseDrawNeedInput = Readonly<{
  input: AiDecisionInput;
  action: LegalAction;
  protectionNeed: CorpFundedRemoteAccessRiskNeed;
  directInstallRouteState: CorpScoreDefenseDirectInstallRouteState;
  drawActionProjection: CorpScoreDefenseDrawActionProjection;
  attemptState: CorpScoreDefenseDrawAttemptState;
  agendaCapacityDefenseConversionAvailable?: boolean;
  deterministicParentContinuationActionId?: string;
}>;

// Private simulator observation. These are the facts of this scan before
// drawing, never a quote for a future installation or a glimpse of R&D.
export type CorpScoreDrawObservation = {
  version: number;
  action: string;
  project: string;
  need: string;
  fort: string;
  clicks: number;
  drawClicks: number;
  hardClicks: number;
  creditReserve: number;
  exposed: boolean;
  hand: number;
  capacity: number;
  cards: number;
  net: number;
  sameTurn: boolean;
  cleanup: boolean;
  remaining: number;
  suitable: number;
  reconciled: number | null;
};

export function corpMissingConcreteScoreDefenseDrawNeed(
  args: CorpMissingConcreteScoreDefenseDrawNeedInput,
  observations?: CorpScoreDrawObservation[],
): CorpScoreDefenseDrawNeed | undefined {
  const {
    input,
    action,
    protectionNeed,
    directInstallRouteState,
    drawActionProjection,
    attemptState,
  } = args;
  const stateVersion = input.playerView.stateVersion;
  if (
    input.side !== "corp" ||
    !input.legalActions.includes(action) ||
    protectionNeed.observedAtStateVersion !== stateVersion ||
    protectionNeed.baseline.knowledge !== "known" ||
    protectionNeed.baseline.fundedProtection ||
    directInstallRouteState.knowledge !== "known" ||
    directInstallRouteState.disposition !== "effect_missing" ||
    drawActionProjection.knowledge !== "known" ||
    drawActionProjection.actionId !== action.actionId ||
    drawActionProjection.observedAtStateVersion !== stateVersion ||
    action.expiresAtStateVersion !== stateVersion ||
    attemptState.residentAttemptedThisTurn ||
    attemptState.eventTailAttemptedThisTurn ||
    attemptState.eventTailAttemptedThisTurn !==
      corpOptionalDrawAttemptedInEventTailThisTurn(input)
  ) {
    return undefined;
  }
  const exactClickCost = exactLegalActionClickCost(action);
  const exactDrawCount = exactLegalActionDrawCount(action);
  if (
    exactClickCost === undefined ||
    exactClickCost <= 0 ||
    drawActionProjection.clickCost !== exactClickCost ||
    exactDrawCount === undefined ||
    drawActionProjection.cardsDrawn !== exactDrawCount ||
    !nonNegativeSafeInteger(drawActionProjection.netHandDelta) ||
    drawActionProjection.netHandDelta > drawActionProjection.cardsDrawn
  ) {
    return undefined;
  }
  const handCount = input.playerView.own.gripOrHq.length;
  const maxHandSize = input.playerView.own.maxHandSize;
  const clicks = input.playerView.own.clicks;
  const hardClickReserve = protectionNeed.scoreReserve.hardClickReserve;
  if (
    !nonNegativeSafeInteger(maxHandSize) ||
    maxHandSize <= 2 ||
    !nonNegativeSafeInteger(clicks) ||
    !nonNegativeSafeInteger(hardClickReserve) ||
    protectionNeed.baseline.availableCorpCredits !==
      input.playerView.own.credits ||
    protectionNeed.baseline.availableCorpClicks !== clicks
  ) {
    return undefined;
  }
  const deterministicParentContinuation =
    args.deterministicParentContinuationActionId === undefined
      ? undefined
      : input.legalActions.find(
          (candidate) =>
            candidate.actionId ===
              args.deterministicParentContinuationActionId &&
            candidate.side === "corp" &&
            candidate.type === "advance_card" &&
            candidate.expiresAtStateVersion === stateVersion,
        );
  if (
    deterministicParentContinuation &&
    clicks <= drawActionProjection.clickCost + hardClickReserve
  ) {
    return undefined;
  }
  const projectedHandAfterDraw = handCount + drawActionProjection.netHandDelta;
  if (
    projectedHandAfterDraw > maxHandSize &&
    args.agendaCapacityDefenseConversionAvailable === true
  ) {
    return undefined;
  }
  const projectedHandAfterDrawAndInstall = projectedHandAfterDraw - 1;
  const sameTurnFollowupAvailable =
    clicks >= drawActionProjection.clickCost + 1 + hardClickReserve &&
    projectedHandAfterDrawAndInstall <= maxHandSize;
  const targetServer = input.playerView.servers.find(
    (server) => server.id === protectionNeed.targetServerId,
  );
  const exposedAgendaParent =
    targetServer?.root.some(
      (card) => card.known === true && card.type === "agenda",
    ) === true;
  const safeMultiTurnProgressAvailable =
    !exposedAgendaParent &&
    hardClickReserve === 0 &&
    clicks >= drawActionProjection.clickCost &&
    input.playerView.own.credits >=
      protectionNeed.baseline.totalScoreReserveCredits &&
    projectedHandAfterDraw <= maxHandSize;
  if (!sameTurnFollowupAvailable && !safeMultiTurnProgressAvailable) {
    return undefined;
  }
  const cleanupReplacementDraw =
    sameTurnFollowupAvailable && projectedHandAfterDraw > maxHandSize;
  const targetDensity = corpScoreDefenseEffectSuitableIceDensity(
    input,
    protectionNeed,
  );
  if (
    targetDensity.confidence !== "deck_snapshot" ||
    !positiveSafeInteger(targetDensity.remainingDeckCount) ||
    !positiveSafeInteger(targetDensity.remainingSuitableIceCount) ||
    typeof targetDensity.remainingSuitableIceDensity !== "number" ||
    !Number.isFinite(targetDensity.remainingSuitableIceDensity) ||
    targetDensity.remainingSuitableIceDensity <= 0
  ) {
    return undefined;
  }
  if (observations) {
    // Independently reconcile the deck balance with the visible zones.
    // A missing or divergent inventory must stay distinguishable.
    const inventory = knownCorpRdDefinitionCounts(input);
    const ids = new Set(targetDensity.suitableDefinitionIds);
    observations.push({
      version: stateVersion,
      action: action.actionId,
      project: protectionNeed.parentProjectId,
      need: protectionNeed.needId,
      fort: protectionNeed.targetServerId,
      clicks,
      drawClicks: exactClickCost,
      hardClicks: hardClickReserve,
      creditReserve: protectionNeed.baseline.totalScoreReserveCredits,
      exposed: exposedAgendaParent,
      hand: handCount,
      capacity: maxHandSize,
      cards: exactDrawCount,
      net: drawActionProjection.netHandDelta,
      sameTurn: sameTurnFollowupAvailable,
      cleanup: cleanupReplacementDraw,
      remaining: targetDensity.remainingDeckCount,
      suitable: targetDensity.remainingSuitableIceCount,
      reconciled: inventory
        ? [...inventory].reduce(
            (n, [id, copies]) => n + (ids.has(id) ? copies : 0),
            0,
          )
        : null,
    });
  }
  return {
    needId: `score-defense-draw:${protectionNeed.needId}:${action.actionId}`,
    parentProjectId: protectionNeed.parentProjectId,
    serverId: protectionNeed.targetServerId,
    cleanupReplacementDraw,
    evidence: [
      `protection_need:${protectionNeed.needId}`,
      `parent_project:${protectionNeed.parentProjectId}`,
      `target_server:${protectionNeed.targetServerId}`,
      "funded_protection_baseline:known_unprotected",
      "direct_install_route_disposition:effect_missing",
      `score_defense_exposed_agenda_parent:${exposedAgendaParent}`,
      `score_defense_cleanup_replacement_draw:${cleanupReplacementDraw}`,
      `score_defense_draw_followup_horizon:${
        sameTurnFollowupAvailable ? "same_turn" : "multi_turn_progress"
      }`,
      `score_defense_draw_action_click_cost:${drawActionProjection.clickCost}`,
      `score_defense_draw_cards_drawn:${drawActionProjection.cardsDrawn}`,
      `score_defense_draw_net_hand_delta:${drawActionProjection.netHandDelta}`,
      `score_defense_hard_click_reserve:${hardClickReserve}`,
      "score_defense_optional_draw_already_attempted:false",
      ...targetDensity.evidence,
      `hand_count:${handCount}`,
      `max_hand_size:${maxHandSize}`,
      `projected_hand_after_draw:${projectedHandAfterDraw}`,
      `projected_hand_after_draw_and_install:${projectedHandAfterDrawAndInstall}`,
    ],
  };
}

function exactLegalActionDrawCount(action: LegalAction): number | undefined {
  const [candidate] = buildActionSemanticCandidates({ legalActions: [action] });
  if (!candidate) throw Error("corp_defense_draw_semantics_missing");
  const transition = corpZoneTransitionProjectionStatus(candidate, action);
  if (transition.status === "malformed")
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      removalCondition:
        "Supply the complete current source/action/version-bound Engine zone-transition quote for defensive draw.",
    });
  if (transition.status !== "not_applicable")
    return transition.status === "guaranteed"
      ? transition.projection.grossDrawCount
      : undefined;
  for (const key of ["drawCardsAmount", "drawAmount", "drawCount"] as const) {
    const value = action.payload?.[key];
    if (positiveSafeInteger(value)) return value;
    if (value !== undefined) return undefined;
  }
  return action.type === "draw_card" && action.source === "basic_action"
    ? 1
    : undefined;
}

function positiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function exactLegalActionClickCost(action: LegalAction): number | undefined {
  let clickCost = 0;
  for (const cost of action.costs) {
    const value = cost.clicks ?? 0;
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      !Number.isInteger(value) ||
      value < 0
    ) {
      return undefined;
    }
    clickCost += value;
  }
  return Number.isSafeInteger(clickCost) ? clickCost : undefined;
}

export function latestCorpMandatoryDrawIndex(input: AiDecisionInput): number {
  const eventTail = input.eventTail ?? [];
  for (let index = eventTail.length - 1; index >= 0; index -= 1) {
    const event = eventTail[index]!;
    if (
      event.type === "mandatory_draw" &&
      event.publicPayload?.actor === "corp"
    )
      return index;
  }
  return -1;
}

export function corpOptionalStartDrawTakenInEventTailThisTurn(
  input: AiDecisionInput,
  mandatoryIndex = latestCorpMandatoryDrawIndex(input),
): boolean {
  const mandatoryDraw = input.eventTail?.[mandatoryIndex];
  return positiveSafeInteger(
    mandatoryDraw?.publicPayload?.corpMandatoryOptionalAgendaCardCount,
  );
}

export function corpOptionalDrawAttemptedInEventTailThisTurn(
  input: AiDecisionInput,
): boolean {
  const eventTail = input.eventTail ?? [];
  const latestMandatoryDrawIndex = latestCorpMandatoryDrawIndex(input);
  if (latestMandatoryDrawIndex < 0) return false;
  return eventTail
    .slice(latestMandatoryDrawIndex + 1)
    .some(
      (event) =>
        event.type === "draw_card" && event.publicPayload?.actor === "corp",
    );
}

export function corpOptionalDrawCapacity(
  input: AiDecisionInput,
  action: LegalAction,
): CorpOptionalDrawCapacity {
  const handCount = input.playerView.own.gripOrHq.length;
  const maxHandSize = input.playerView.own.maxHandSize;
  const projectedDrawCount = corpProjectedDrawCount(action);
  const freeSlotsBefore = Math.max(0, maxHandSize - handCount);
  const netHandDelta =
    projectedDrawCount > 0 ? projectedDrawHandDelta(action) : undefined;
  const freeSlotsAfter = maxHandSize - handCount - (netHandDelta ?? 0);
  return {
    eligible:
      nonNegativeSafeInteger(maxHandSize) &&
      maxHandSize > 2 &&
      netHandDelta !== undefined &&
      freeSlotsAfter >= 0,
    handCount,
    maxHandSize,
    projectedDrawCount,
    freeSlotsBefore,
    freeSlotsAfter,
  };
}

function firstBasicFunding(input: AiDecisionInput) {
  return decisionDerivedValue(input, firstBasicFunding, () => {
    for (const { action, gain } of corpBasicCreditOffers(input)) {
      const clicks = exactLegalActionClickCost(action);
      if (
        clicks !== undefined && clicks > 0 &&
        action.costs.every((cost) =>
          Object.entries(cost).every(([key, value]) => key === "clicks" || value === 0),
        )
      )
        return { actionId: action.actionId, gain, clicks };
    }
    return undefined;
  });
}

export function corpMissingConcreteDefenseDrawNeed(
  input: AiDecisionInput,
  action: LegalAction,
  capacity = corpOptionalDrawCapacity(input, action),
  centralAllocation?: CorpCentralDefenseAllocation,
  directInstallRouteState?: CorpCentralDefenseDirectInstallRouteState,
  installedRezPreparations: readonly CorpRestrictedRezPreparation[] = [],
): CorpMissingConcreteDefenseDrawNeed | undefined {
  const boundedOverflowSearch =
    capacity.maxHandSize > 2 &&
    capacity.projectedDrawCount > 0 &&
    projectedDrawHandDelta(action) === 1 &&
    capacity.handCount <= capacity.maxHandSize + 1;
  if (!capacity.eligible && !boundedOverflowSearch) return undefined;
  const followupCapacity = corpPostDrawDefenseFollowupCapacity(input, action);
  if (!followupCapacity) return undefined;
  if (input.playerView.own.stackOrRdCount <= 1) return undefined;
  const deckDensity = buildCorpIceDensityProfile(input);
  if (
    deckDensity.confidence !== "deck_snapshot" ||
    deckDensity.remainingIceCount === undefined ||
    deckDensity.remainingIceCount === 0
  ) {
    return undefined;
  }
  const target = corpMissingConcreteCentralDefenseTarget(
    input,
    centralAllocation,
    directInstallRouteState,
  );
  if (!target) return undefined;
  // Missing current liquidity does not imply missing ICE. A current, exactly
  // bound preparation for an already installed blocker needs no speculative
  // draw. Unknown or ineffective projected protection does not suppress draw.
  const server = input.playerView.servers.find(
    (entry) => entry.id === target.serverId,
  )!;
  const basicFunding = firstBasicFunding(input);
  const liquidBasicGain = (clicks: number) =>
    basicFunding
      ? basicCorpPoolGain(basicFunding, clicks, input.playerView.own.corpCreditGainDebt ?? 0)
      : 0;
  if (basicFunding) {
    const creditsAfterBasicFunding = (clicks: number) =>
      input.playerView.own.credits + liquidBasicGain(clicks);
    // Even an unseen free-to-rez ICE needs a placement at this central.
    // Other funding or conversion offers require their own projection.
    if (
      capacity.freeSlotsAfter < 0 &&
      action.type === "draw_card" &&
      action.source === "basic_action" &&
      action.costs.every((cost) =>
        Object.entries(cost).every(
          ([key, value]) => key === "clicks" || value === 0,
        ),
      ) &&
      input.legalActions.every(
        (head) =>
          head.type === "install_card" ||
          head.type === "end_turn" ||
          head.actionId === action.actionId ||
          head.actionId === basicFunding.actionId,
      )
    ) {
      const minimum = minimumCorpIceInstallCredits(
        input.playerView,
        target.serverId,
      );
      if (
        minimum !== undefined &&
        minimum >
          creditsAfterBasicFunding(followupCapacity.remainingActionCapacity - 1)
      )
        return undefined;
    }
    // Only the free balance after expiry and the mandatory payment
    // survives to a Runner approach. An unclaimed counter is separate.
    const availableAfterFunding =
      creditsAfterBasicFunding(input.playerView.own.clicks) -
      (input.playerView.own.installRezOnlyCredits ?? 0) -
      (currentCorpCreditObligation(input) ?? 0);
    // Stored payouts belong only to this installed ICE's rez. They cannot
    // finance the draw, a future placement or another receiver as well.
    for (const ice of server.ice) {
      const quote = ice.effectiveRezCostQuote;
      if (
        ice.rezzed ||
        !quote?.complete ||
        quote.context !== "installed" ||
        quote.cardId !== ice.instanceId ||
        quote.targetServerId !== server.id ||
        quote.projectedServerId !== server.id ||
        quote.expiresAtStateVersion !== input.playerView.stateVersion ||
        quote.mandatoryAdditionalCosts.agendaPoints !== 0 ||
        !nonNegativeSafeInteger(quote.finalCredits) ||
        (quote.finalCredits > availableAfterFunding &&
          !hasSingleStoredRezPayment(input, availableAfterFunding, quote))
      )
        continue;
      if (
        installedCentralIceProtectsAfterFunding(
          input,
          server,
          ice.instanceId,
          Math.max(availableAfterFunding, quote.finalCredits),
        )
      )
        return undefined;
    }
  }
  for (const preparation of installedRezPreparations) {
    const remainingCreditCapacity = liquidBasicGain(
      input.playerView.own.clicks - preparation.clickCost,
    );
    if (
      preparation.targetServerId !== target.serverId ||
      preparation.bank.expiresAtStateVersion !==
        input.playerView.stateVersion ||
      !nonNegativeSafeInteger(preparation.clickCost) ||
      !nonNegativeSafeInteger(preparation.remainingGeneralCreditGap) ||
      preparation.remainingGeneralCreditGap > remainingCreditCapacity ||
      !input.legalActions.some(
        (head) =>
          head.actionId === preparation.actionId &&
          head.source === preparation.bank.sourceCardInstanceId,
      ) ||
      !server.ice.some(
        (ice) => ice.instanceId === preparation.targetIceInstanceId,
      )
    )
      continue;
    if (
      installedCentralIceProtectsAfterFunding(
        input,
        server,
        preparation.targetIceInstanceId,
        preparation.requiredRezCredits,
      )
    )
      return undefined;
  }
  if (
    target.serverId === "hq" &&
    action.type === "draw_card" &&
    action.source === "basic_action" &&
    corpLateHqDrawCannotImproveAccess(input)
  ) {
    return undefined;
  }
  return {
    serverId: target.serverId,
    planValue: 1_000 + CORP_MISSING_CONCRETE_DEFENSE_DRAW_VALUE,
    remainingActionCapacity: followupCapacity.remainingActionCapacity,
    urgent: target.centralPressure === "terminal",
    centralPressure: target.centralPressure,
    evidence: [
      `target_server:${target.serverId}`,
      `target_ice_count:${target.iceCount}`,
      "current_central_protection_effect:access_probability_unchanged",
      "effect_capable_concrete_install_available:false",
      ...target.evidence,
      ...deckDensity.evidence,
      ...corpOptionalDrawCapacityEvidence(capacity),
      `central_defense_draw_click_cost:${followupCapacity.drawClickCost}`,
      `central_defense_post_draw_action_capacity:${followupCapacity.remainingActionCapacity}`,
      "central_defense_required_followup_action_capacity:1",
      `central_defense_bounded_overflow_search:${boundedOverflowSearch}`,
    ],
  };
}

/** Use the existing funded Defense assessment and its complete post-rez
 * binding. Restricted preparation funds only its certified target ICE. */
function installedCentralIceProtectsAfterFunding(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  targetIceId: string,
  availableRezCredits: number,
): boolean {
  const protection = assessBestFundedCorpScoreProtection({
    serverIce: server.ice.filter(
      (ice) => ice.rezzed || ice.instanceId === targetIceId,
    ),
    runnerRig: input.playerView.opponent.rig!,
    runnerCredits: input.playerView.opponent.credits,
    targetServerId: server.id,
    observedAtStateVersion: input.playerView.stateVersion,
    availableCorpCredits: availableRezCredits,
    availableCorpClicks: 0,
    availableCorpAgendaPoints: input.playerView.own.agendaPoints,
    scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return protection.knowledge === "known" && protection.fundedProtection;
}

function corpLateHqDrawCannotImproveAccess(input: AiDecisionInput): boolean {
  const view = input.playerView;
  if (
    !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
      remainingDeckCardsBeforeDraw: view.own.stackOrRdCount,
      mandatoryBaseDrawCount: view.corpMandatoryBaseDrawQuote?.baseCount,
      netDeckConsumption: 1,
      terminalNeedBeforeMandatoryDraw: false,
    })
  ) {
    return false;
  }
  const hq = view.servers.find((server) => server.id === "hq");
  const remaining = knownCorpRdDefinitionCounts(input);
  const runnerRig = view.opponent.rig;
  // An installed root can change the theft price or the access itself.
  if (!hq || hq.root.length !== 0 || !remaining || !runnerRig) return false;

  const agendaIds = new Set<number>();
  for (const card of view.own.gripOrHq) {
    if (card.type !== "agenda") continue;
    if (!card.known || !card.definitionId) return false;
    agendaIds.add(card.definitionId);
  }
  const prospectiveIce: CorpScoreProtectionIceInput[] = [];
  for (const [id, count] of remaining) {
    if (!count) continue;
    const facts = planningCardFactsByDefinitionId(id);
    if (facts?.type === "agenda") agendaIds.add(id);
    if (facts?.type !== "ice") continue;
    const engine = planningCardByDefinitionId(id)?.engine;
    if (
      !engine ||
      engine.variableRez ||
      (engine.abilities?.length ?? 0) !== 0 ||
      facts.strengthModel.kind !== "fixed" ||
      facts.strength === undefined ||
      !facts.subroutines?.length ||
      facts.subroutines.some((subroutine) => subroutine.type !== "end_the_run")
    ) {
      return false;
    }
    prospectiveIce.push({
      instanceId: `deck-access-defense:${id}`,
      definitionId: id,
      known: true,
      rezzed: true,
      strength: facts.strength,
      subtypes: facts.subtypes?.slice(),
    });
  }
  if (prospectiveIce.length === 0) return false;
  // These are hypothetical deck definitions, not installed ICE with an
  // Engine-bound encounter quote. With a visible conditional breaker source,
  // the no-improvement proof is unknown: printed strength cannot replace
  // the missing contribution. Keep the actual ICE consumer strict.
  if (
    runnerRig.some(
      (card) =>
        card.known && conditionalBreakerStrengthModifier(card.definitionId),
    )
  ) {
    return false;
  }
  let stealReserve = 0;
  for (const id of agendaIds) {
    const credits = quoteAgendaDefinitionSelfStealCreditCost(id, hq.id);
    if (credits === undefined) return false;
    stealReserve = Math.max(stealReserve, credits);
  }

  // Give the defense every quoted installed rez option and a free rez of
  // the potential draw. This tests whether any placement can prevent access.
  let installedRezCreditCeiling = 0;
  for (const ice of hq.ice) {
    if (ice.rezzed) continue;
    const quote = ice.effectiveRezCostQuote;
    if (!quote?.complete || quote.context !== "installed") return false;
    if (quote.costKind === "variable") {
      if (quote.variableParameter.kind !== "alternate_subtype") return false;
      installedRezCreditCeiling += Math.max(
        quote.finalCredits,
        quote.variableParameter.alternateSubtypesFinalCredits,
      );
    } else {
      installedRezCreditCeiling += quote.finalCredits;
    }
  }
  const runnerCreditsAfterStealReserve = view.opponent.credits - stealReserve;
  for (const ice of prospectiveIce) {
    for (let position = 0; position <= hq.ice.length; position++) {
      const assessment = assessBestFundedCorpScoreProtection({
        serverIce: [
          ...hq.ice.slice(0, position),
          ice,
          ...hq.ice.slice(position),
        ],
        runnerRig,
        runnerDeckCount: view.opponent.deckCount,
        runnerCredits: runnerCreditsAfterStealReserve,
        runnerCreditPoolHorizon: "next_runner_turn",
        targetServerId: hq.id,
        observedAtStateVersion: view.stateVersion,
        availableCorpCredits: installedRezCreditCeiling,
        availableCorpClicks: view.own.clicks,
        availableCorpAgendaPoints: view.own.agendaPoints,
        scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        requireCompleteRezAssessment: true,
      });
      if (
        assessment.knowledge !== "known" ||
        compareExactProbabilities(
          assessment.protection.runnerAccessSuccessProbability,
          CORP_FULL_ACCESS_PROBABILITY,
        ) !== 0
      ) {
        return false;
      }
    }
  }
  return true;
}

function corpPostDrawDefenseFollowupCapacity(
  input: AiDecisionInput,
  action: LegalAction,
):
  | {
      drawClickCost: number;
      remainingActionCapacity: number;
    }
  | undefined {
  const currentClicks = input.playerView.own.clicks;
  const drawClickCost = exactLegalActionClickCost(action);
  if (
    !nonNegativeSafeInteger(currentClicks) ||
    drawClickCost === undefined ||
    drawClickCost > currentClicks
  ) {
    return undefined;
  }
  const remainingActionCapacity = currentClicks - drawClickCost;
  return remainingActionCapacity >= 1
    ? { drawClickCost, remainingActionCapacity }
    : undefined;
}

function corpMissingConcreteCentralDefenseTarget(
  input: AiDecisionInput,
  allocation: CorpCentralDefenseAllocation | undefined,
  directInstallRouteState:
    | CorpCentralDefenseDirectInstallRouteState
    | undefined,
):
  | {
      serverId: "hq" | "rd";
      iceCount: number;
      centralPressure: "material" | "acute" | "terminal";
      evidence: string[];
    }
  | undefined {
  if (allocation?.status !== "known") return undefined;
  const serverId = allocation.selectedServerId;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  const facts = allocation.evidence[serverId];
  const pressureActive =
    facts.threat !== "none" ||
    facts.expectedAgendaLoss.numerator > 0 ||
    facts.expectedTrashableLoss.numerator > 0 ||
    facts.isMultiaccess ||
    facts.recentRunOrAccessEvents > 0 ||
    facts.recentSuccessfulAccessRunnerTurns > 0 ||
    facts.serverBoundEffectIds.length > 0;
  if (
    !pressureActive ||
    !server ||
    !Array.isArray(input.playerView.opponent.rig) ||
    directInstallRouteState?.knowledge !== "known" ||
    directInstallRouteState.disposition !== "effect_missing"
  ) {
    return undefined;
  }
  const currentProtection = assessCorpScoreProtection({
    serverIce: server.ice,
    runnerRig: input.playerView.opponent.rig,
    runnerCredits: input.playerView.opponent.credits,
    maximumRunnerAccessSuccessProbability: CORP_FULL_ACCESS_PROBABILITY,
  });
  if (
    currentProtection.knowledge !== "known" ||
    compareExactProbabilities(
      currentProtection.runnerAccessSuccessProbability,
      CORP_FULL_ACCESS_PROBABILITY,
    ) !== 0
  ) {
    return undefined;
  }
  return {
    serverId,
    iceCount: server.ice.length,
    centralPressure: facts.threat === "none" ? "material" : facts.threat,
    evidence: [
      "central_defense_allocation_known:true",
      `central_defense_selected_server:${serverId}`,
      `central_defense_threat:${facts.threat}`,
      `central_defense_expected_agenda_loss:${facts.expectedAgendaLoss.numerator}/${facts.expectedAgendaLoss.denominator}`,
      `central_defense_expected_trashable_loss:${facts.expectedTrashableLoss.numerator}/${facts.expectedTrashableLoss.denominator}`,
      `central_defense_multiaccess:${facts.isMultiaccess}`,
      `central_defense_recent_pressure:${facts.recentRunOrAccessEvents}`,
      `central_defense_current_access_probability:${currentProtection.runnerAccessSuccessProbability.numerator}/${currentProtection.runnerAccessSuccessProbability.denominator}`,
      `central_defense_direct_install_disposition:${directInstallRouteState.disposition}`,
      ...facts.serverBoundEffectIds.map(
        (effectId) => `central_defense_server_effect:${effectId}`,
      ),
    ],
  };
}

export function corpProjectedDrawCount(action: LegalAction): number {
  return exactLegalActionDrawCount(action) ?? 0;
}

function projectedDrawHandDelta(action: LegalAction): number | undefined {
  // Reuse the action projection's source consumption and zone-transition facts.
  // Gross draws still govern deck consumption; only net hand growth needs slots.
  const [candidate] = buildActionSemanticCandidates({ legalActions: [action] });
  return candidate?.economyProjection?.netHandDelta;
}

function corpOptionalDrawCapacityEvidence(
  capacity: CorpOptionalDrawCapacity,
): string[] {
  return [
    `hand_count:${capacity.handCount}`,
    `max_hand_size:${capacity.maxHandSize}`,
    `projected_draw_count:${capacity.projectedDrawCount}`,
    `free_slots_before:${capacity.freeSlotsBefore}`,
    `free_slots_after:${capacity.freeSlotsAfter}`,
  ];
}
