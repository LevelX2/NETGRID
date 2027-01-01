import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import { knownCorpHand } from "./visible-hand-facts";
import { currentLegalActionsById } from "../actions/current-legal-action";
import { currentCandidateFact } from "../actions/action-candidate-facts";
import { costProfileForAction } from "../actions/action-cost-timing";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { corpZoneTransitionProjectionStatus } from "../actions/action-economy-projection";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "./corp-draw-admission";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export function requireCorpMandatoryGrossDrawCount(
  input: AiDecisionInput,
): number {
  const {
    corpMandatoryGrossDrawCount: gross,
    corpMandatoryBaseDrawQuote: base,
  } = input.playerView;
  if (
    typeof gross !== "number" ||
    !Number.isSafeInteger(gross) ||
    !base ||
    !Number.isSafeInteger(base.baseCount) ||
    base.baseCount < 1 ||
    gross < base.baseCount
  ) {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition:
        "Supply the current Engine mandatory gross draw before any known return to R&D.",
    });
  }
  return gross;
}

export function exactCurrentCorpDrawAdmissionProjection(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
) {
  return currentCandidateFact(input, candidate, projectCurrentCorpDraw);
}

function projectCurrentCorpDraw(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
):
  | {
      cardsDrawn: number;
      quotedOperationDrawCount?: number;
      visibleDrawReplacement?: true;
      netDeckConsumption: number;
      netHandDelta: number;
      selfContainedDispositionCount: number;
      hqCardsRecycledBeforeDrawCount: number;
      mandatoryBaseDrawCount?: number;
      mandatoryGrossDrawCount?: number;
      clickCost: number;
    }
  | undefined {
  if (exactCurrentBasicCorpDrawCandidate(input, candidate)) {
    return {
      cardsDrawn: 1,
      netDeckConsumption: 1,
      netHandDelta: 1,
      selfContainedDispositionCount: 0,
      hqCardsRecycledBeforeDrawCount: 0,
      clickCost: 1,
    };
  }
  const projection = candidate.economyProjection;
  const action = currentLegalActionsById(input).get(candidate.actionId);
  if (!action) return undefined;
  const zoneTransition = corpZoneTransitionProjectionStatus(candidate, action);
  const { clickCost, creditCost, additionalCosts } = candidate.costProfile;
  if (
    additionalCosts.length > 0 ||
    input.side !== "corp" ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    projection?.timing !== "immediate" ||
    projection.reliability !== "guaranteed" ||
    !Number.isSafeInteger(projection.cardsDrawn) ||
    (projection.cardsDrawn ?? 0) <= 0 ||
    !Number.isSafeInteger(projection.netHandDelta) ||
    input.playerView.own.gripOrHq.length + projection.netHandDelta < 0 ||
    !Number.isSafeInteger(clickCost) ||
    (clickCost ?? 0) <= 0 ||
    !Number.isSafeInteger(creditCost) ||
    (creditCost ?? -1) < 0
  )
    return undefined;
  const total = costProfileForAction(action);
  if (
    total.clickCost === undefined ||
    total.creditCost === undefined ||
    total.additionalCosts.length > 0 ||
    total.clickCost !== clickCost ||
    total.creditCost !== creditCost ||
    !(
      total.clickCost <= input.playerView.own.clicks &&
      total.creditCost <= input.playerView.own.credits
    ) ||
    projection.source !== "legal_action_payload" ||
    projection.confidence !== "high" ||
    !Number.isSafeInteger(projection.netDrawPileDelta) ||
    (projection.netHandDelta < 0 && zoneTransition.status !== "guaranteed")
  )
    return undefined;
  return {
    cardsDrawn: projection.cardsDrawn!,
    netDeckConsumption: -projection.netDrawPileDelta!,
    netHandDelta: projection.netHandDelta,
    selfContainedDispositionCount:
      zoneTransition.status === "guaranteed"
        ? zoneTransition.projection.postDrawDispositionCount
        : 0,
    hqCardsRecycledBeforeDrawCount:
      zoneTransition.status === "guaranteed"
        ? zoneTransition.projection.hqCardsRecycledBeforeDrawCount
        : 0,
    ...(zoneTransition.status === "guaranteed"
      ? {
          ...(zoneTransition.projection.kind === "draw_cards"
            ? {
                quotedOperationDrawCount:
                  zoneTransition.projection.grossDrawCount,
                ...(zoneTransition.projection.visibleDrawReplacementSourceCount
                  ? { visibleDrawReplacement: true as const }
                  : {}),
              }
            : {}),
          mandatoryBaseDrawCount:
            zoneTransition.projection.mandatoryBaseDrawCountAfter,
          mandatoryGrossDrawCount:
            zoneTransition.projection.mandatoryGrossDrawCountAfter,
        }
      : {}),
    clickCost: total.clickCost,
  };
}

/** Guaranteed income after a plain draw, with no target or choice left to
 * bind. Other effects must stay with their own domain. Payment comes first. */
export function currentCorpSearchDrawIncome(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  draw: NonNullable<ReturnType<typeof exactCurrentCorpDrawAdmissionProjection>>,
): number | undefined {
  if (candidate.actionType === "draw_card") return 0;
  const action = currentLegalActionsById(input).get(candidate.actionId);
  const id = candidate.sourceDefinitionId;
  if (
    !id ||
    action?.type !== "play_operation" ||
    action.source !== candidate.sourceCardInstanceId ||
    knownCorpHand(input).byInstance.get(action.source)?.definitionId !== id ||
    action.payload?.drawCardsAmount !== draw.cardsDrawn ||
    draw.netHandDelta !== draw.cardsDrawn - 1
  )
    return;
  const abilities = planningCardByDefinitionId(id)?.engine.abilities;
  const ability = abilities?.length === 1 ? abilities[0] : undefined;
  if (
    ability?.kind !== "on_play" ||
    ability.costs !== "printed" ||
    ability.condition !== undefined
  )
    return;
  let fixedCards = 0,
    conditionalDraw = false,
    credits = 0;
  for (const effect of ability.effects) {
    if (effect.kind === "draw_cards" && effect.recipient === "controller") {
      if (effect.condition) conditionalDraw = true;
      else fixedCards += effect.amount;
    } else if (
      effect.kind === "gain_credits" &&
      effect.per === undefined &&
      !effect.condition &&
      (effect.recipient === "controller" || effect.recipient === "corp")
    )
      credits += effect.amount;
    else return;
  }
  // Only the bound Engine projection resolves which draw effects apply.
  const cards = conditionalDraw ? draw.quotedOperationDrawCount : fixedCards;
  if (
    cards !== draw.cardsDrawn ||
    credits !== (candidate.economyProjection?.grossLiquidCreditGain ?? 0)
  )
    return;
  return settleCorpCreditGainDebt(
    credits,
    input.playerView.own.corpCreditGainDebt ?? 0,
  ).poolGain;
}

export function corpCandidateProjectsCardDraw(
  candidate: ActionSemanticCandidate,
): boolean {
  if (candidate.semanticActionType === "draw.card") return true;
  if (candidate.corpDrawHorizonQuote) return true;
  const cardsDrawn = candidate.economyProjection?.cardsDrawn;
  return (
    typeof cardsDrawn === "number" &&
    Number.isFinite(cardsDrawn) &&
    cardsDrawn > 0
  );
}

export function corpCandidatePreservesVoluntaryDrawHorizon(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  terminalNeedBeforeMandatoryDraw = false,
): boolean {
  const quotedAction = currentLegalActionsById(input).get(candidate.actionId);
  if (quotedAction?.payload?.operationRdTrashAmount !== undefined) {
    const consumption = quotedAction.payload.operationRdTrashAmount;
    if (
      typeof consumption !== "number" ||
      !Number.isSafeInteger(consumption) ||
      consumption < 0 ||
      consumption > input.playerView.own.stackOrRdCount
    )
      return false;
    const gross = requireCorpMandatoryGrossDrawCount(input);
    return !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
      remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
      netDeckConsumption: consumption,
      mandatoryBaseDrawCount:
        input.playerView.corpMandatoryBaseDrawQuote!.baseCount,
      mandatoryGrossDrawCount: gross,
      terminalNeedBeforeMandatoryDraw,
    });
  }
  const horizon = candidate.corpDrawHorizonQuote;
  if (horizon)
    return (
      horizon.complete &&
      input.playerView.own.stackOrRdCount >= horizon.grossDrawCountMaximum &&
      !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
        remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
        netDeckConsumption: horizon.netDeckConsumptionMaximum,
        mandatoryBaseDrawCount: horizon.mandatoryBaseDrawCountMaximum,
        mandatoryGrossDrawCount: horizon.mandatoryGrossDrawCountMaximum,
        terminalNeedBeforeMandatoryDraw,
      })
    );
  const cardsDrawn =
    candidate.semanticActionType === "draw.card"
      ? 1
      : candidate.economyProjection?.cardsDrawn;
  const netDeckConsumption =
    candidate.semanticActionType === "draw.card" &&
    candidate.sourceKind === "basic_action"
      ? 1
      : candidate.economyProjection?.netDrawPileDelta !== undefined
        ? -candidate.economyProjection.netDrawPileDelta
        : undefined;
  if (!corpCandidateProjectsCardDraw(candidate)) return true;
  const zone =
    quotedAction && corpZoneTransitionProjectionStatus(candidate, quotedAction);
  if (zone && zone.status !== "not_applicable") {
    if (zone.status !== "guaranteed") return false;
    const q = zone.projection;
    return !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
      remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
      netDeckConsumption: -q.netRdDelta,
      mandatoryBaseDrawCount: q.mandatoryBaseDrawCountAfter,
      mandatoryGrossDrawCount: q.mandatoryGrossDrawCountAfter,
      terminalNeedBeforeMandatoryDraw,
    });
  }
  if (
    !Number.isSafeInteger(cardsDrawn) ||
    (cardsDrawn ?? 0) <= 0 ||
    !Number.isSafeInteger(netDeckConsumption)
  )
    return false;
  return !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
    remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
    mandatoryBaseDrawCount:
      input.playerView.corpMandatoryBaseDrawQuote?.baseCount,
    mandatoryGrossDrawCount: input.playerView.corpMandatoryGrossDrawCount,
    netDeckConsumption: netDeckConsumption!,
    terminalNeedBeforeMandatoryDraw,
  });
}

export function exactCurrentBasicCorpDrawCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  if (
    candidate.sourceKind !== "basic_action" ||
    candidate.semanticActionType !== "draw.card" ||
    candidate.costProfile.clickCost !== 1 ||
    (candidate.costProfile.creditCost !== undefined &&
      candidate.costProfile.creditCost !== 0) ||
    candidate.costProfile.additionalCosts.length > 0
  ) {
    return false;
  }
  const action = currentLegalActionsById(input).get(candidate.actionId);
  if (
    input.side !== "corp" ||
    action?.type !== "draw_card" ||
    action.source !== "basic_action" ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0
  ) {
    return false;
  }
  const {
    clickCost: totalClicks,
    creditCost: totalCredits,
    additionalCosts,
  } = costProfileForAction(action);
  if (
    totalClicks === undefined ||
    totalCredits === undefined ||
    additionalCosts.length > 0
  )
    return false;
  return (
    totalClicks === 1 &&
    totalCredits === 0 &&
    input.playerView.own.stackOrRdCount > 0 &&
    Number.isSafeInteger(input.playerView.own.gripOrHq.length) &&
    Number.isSafeInteger(input.playerView.own.maxHandSize)
  );
}
