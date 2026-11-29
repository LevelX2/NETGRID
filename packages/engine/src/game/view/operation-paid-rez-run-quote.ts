import type { GameState, LegalAction } from "@netgrid/shared";
import {
  operationIceRezCreditReduction,
  quoteCorpRezCost,
} from "../payment/corp-rez-cost";
import { visibleCorpCard } from "./card-view";
import { projectCorpIcePostRezRunQuote } from "./visible-post-rez-run-quote";

/** Facts for an actual operation offer, without a parallel choice or mutation. */
export function operationPaidRezRunQuotePayload(
  state: GameState,
  action: LegalAction,
): Record<string, string> | undefined {
  if (
    action.type !== "play_operation" ||
    action.payload?.operationRezEffect !== true
  )
    return undefined;
  const source = state.cardInstances[action.source],
    targetId = action.payload.targetCardId;
  if (
    !source ||
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "hq" ||
    !state.corp.hq.includes(action.source) ||
    action.side !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    typeof targetId !== "string"
  )
    throw new Error("OPERATION_REZ_PROJECTION_BINDING_INVALID");
  const reduction = operationIceRezCreditReduction(state, action.source),
    additional = action.payload.variableRezAdditionalCost;
  if (
    additional !== undefined &&
    (typeof additional !== "number" ||
      !Number.isSafeInteger(additional) ||
      additional < 0)
  )
    throw new Error("OPERATION_REZ_PROJECTION_VARIANT_INVALID");
  const quote = quoteCorpRezCost(state, targetId, {
    operationCreditReductionSourceCardId: action.source,
    ...(typeof additional === "number"
      ? { additionalCreditCost: additional }
      : {}),
  });
  const playCost = action.costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    ),
    creditCost = playCost + quote.finalCredits;
  if (
    !quote.canPay ||
    creditCost > state.corp.credits ||
    action.payload.operationRezCreditReduction !== reduction ||
    action.payload.operationRezCreditCost !== quote.finalCredits ||
    action.payload.rezCostPaid !== quote.finalCredits
  )
    throw new Error("OPERATION_REZ_PROJECTION_COST_INVALID");
  const visible = visibleCorpCard(state, targetId, "corp", "ice"),
    postRez =
      visible &&
      projectCorpIcePostRezRunQuote(
        state,
        targetId,
        visible,
        action,
        "installed",
        undefined,
        undefined,
        creditCost,
      );
  if (!postRez) throw new Error("OPERATION_REZ_PROJECTION_TARGET_INVALID");
  return {
    operationPaidRezRunQuoteJson: JSON.stringify({
      operationActionId: action.actionId,
      sourceCardId: action.source,
      sourceDefinitionId: source.definitionId,
      targetCardId: targetId,
      stateVersion: state.stateVersion,
      creditCost,
      reduction,
      postRez,
    }),
  };
}
