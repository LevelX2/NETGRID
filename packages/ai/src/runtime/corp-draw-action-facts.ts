import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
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
):
  | {
      cardsDrawn: number;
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
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  if (!action) return undefined;
  const zoneTransition = corpZoneTransitionProjectionStatus(candidate, action);
  if (
    !exactCurrentCorpScoreMaterialDrawCandidate(input, candidate) ||
    projection?.source !== "legal_action_payload" ||
    projection.reliability !== "guaranteed" ||
    projection.confidence !== "high" ||
    !Number.isSafeInteger(projection.cardsDrawn) ||
    (projection.cardsDrawn ?? 0) <= 0 ||
    !Number.isSafeInteger(projection.netDrawPileDelta) ||
    !Number.isSafeInteger(projection.netHandDelta) ||
    (projection.netHandDelta < 0 && zoneTransition.status !== "guaranteed") ||
    !Number.isSafeInteger(candidate.costProfile.clickCost) ||
    (candidate.costProfile.clickCost ?? 0) <= 0
  ) {
    return undefined;
  }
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
          mandatoryBaseDrawCount:
            zoneTransition.projection.mandatoryBaseDrawCountAfter,
          mandatoryGrossDrawCount:
            zoneTransition.projection.mandatoryGrossDrawCountAfter,
        }
      : {}),
    clickCost: candidate.costProfile.clickCost!,
  };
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
  const quotedAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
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
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const zone = action && corpZoneTransitionProjectionStatus(candidate, action);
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
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "draw_card" ||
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

function exactCurrentCorpScoreMaterialDrawCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  if (exactCurrentBasicCorpDrawCandidate(input, candidate)) return true;
  if (
    !corpCandidateProjectsCardDraw(candidate) ||
    candidate.costProfile.additionalCosts.length > 0
  ) {
    return false;
  }
  const projection = candidate.economyProjection;
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const cardsDrawn = projection?.cardsDrawn;
  const netHandDelta = projection?.netHandDelta;
  const clickCost = candidate.costProfile.clickCost;
  const creditCost = candidate.costProfile.creditCost;
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    projection?.timing !== "immediate" ||
    projection.reliability !== "guaranteed" ||
    !Number.isSafeInteger(cardsDrawn) ||
    (cardsDrawn ?? 0) <= 0 ||
    typeof netHandDelta !== "number" ||
    !Number.isSafeInteger(netHandDelta) ||
    input.playerView.own.gripOrHq.length + netHandDelta < 0 ||
    !Number.isSafeInteger(clickCost) ||
    (clickCost ?? 0) <= 0 ||
    !Number.isSafeInteger(creditCost) ||
    (creditCost ?? -1) < 0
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
    totalClicks === clickCost &&
    totalCredits === creditCost &&
    totalClicks <= input.playerView.own.clicks &&
    totalCredits <= input.playerView.own.credits
  );
}
