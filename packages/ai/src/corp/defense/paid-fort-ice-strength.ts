import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

/** Native scored ability on a card-backed EndTurn, never ordinary turn flow. */
export function readPaidFortIceStrengthOffer(action: LegalAction) {
  const p = action.payload;
  if (
    action.side !== "corp" ||
    action.type !== "end_turn" ||
    action.timingPoint !== "corp_action.main" ||
    action.source === "game_rule" ||
    p?.paidFortIceStrength !== true ||
    typeof p.paidFortIceStrengthSourceDefinitionId !== "number" ||
    !Number.isSafeInteger(p.paidFortIceStrengthSourceDefinitionId) ||
    p.paidFortIceStrengthSourceDefinitionId <= 0 ||
    typeof p.paidFortIceStrengthServerId !== "string" ||
    !/^(hq|rd|archives|r[1-9][0-9]*)$/.test(p.paidFortIceStrengthServerId) ||
    typeof p.paidFortIceStrengthCost !== "number" ||
    !Number.isSafeInteger(p.paidFortIceStrengthCost) ||
    p.paidFortIceStrengthCost < 0 ||
    typeof p.paidFortIceStrengthAmount !== "number" ||
    !Number.isSafeInteger(p.paidFortIceStrengthAmount) ||
    p.paidFortIceStrengthAmount <= 0 ||
    typeof p.paidFortIceStrengthRunnerTurnSerial !== "number" ||
    !Number.isSafeInteger(p.paidFortIceStrengthRunnerTurnSerial) ||
    p.paidFortIceStrengthRunnerTurnSerial <= 0 ||
    action.costs.length !== 1 ||
    action.costs[0]?.credits !== p.paidFortIceStrengthCost ||
    Object.keys(action.costs[0]).some((key) => key !== "credits") ||
    action.targetRequirements.length !== 0
  )
    return undefined;
  return {
    paidFortIceStrength: true as const,
    paidFortIceStrengthSourceDefinitionId:
      p.paidFortIceStrengthSourceDefinitionId,
    paidFortIceStrengthServerId: p.paidFortIceStrengthServerId,
    paidFortIceStrengthCost: p.paidFortIceStrengthCost,
    paidFortIceStrengthAmount: p.paidFortIceStrengthAmount,
    paidFortIceStrengthRunnerTurnSerial: p.paidFortIceStrengthRunnerTurnSerial,
  };
}

export function paidEmptyFortIceStrengthDisposition(
  input: AiDecisionInput,
  action: LegalAction,
): string | undefined {
  const offer = readPaidFortIceStrengthOffer(action);
  if (
    !offer ||
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return undefined;
  const view = input.playerView;
  if (
    typeof view.turnSerial !== "number" ||
    offer.paidFortIceStrengthRunnerTurnSerial !== view.turnSerial + 1 ||
    offer.paidFortIceStrengthCost !== 0 ||
    !view.own.scoreArea.some(
      (card) =>
        card.instanceId === action.source &&
        card.definitionId === offer.paidFortIceStrengthSourceDefinitionId,
    ) ||
    !view.servers.some(
      (fort) =>
        fort.id === offer.paidFortIceStrengthServerId && fort.ice.length === 0,
    )
  )
    return undefined;
  return "corp_defense_scored_fort_strength_no_current_ice";
}
