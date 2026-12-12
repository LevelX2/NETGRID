import type { LegalAction } from "./legal-actions";

/** Validates the actor-private binding; contains no resource or strategy choice. */
export function corpInstalledCardCostQuote(action: LegalAction) {
  const quote = action.corpInstalledCardCostQuote;
  const costs = action.costs.flatMap((c) =>
    c.trashInstalledCardId ? [c.trashInstalledCardId] : [],
  );
  if (!quote && (action.side !== "corp" || !costs.length)) return undefined;
  if (
    !quote ||
    action.side !== "corp" ||
    costs.length !== 1 ||
    quote.schemaVersion !== "corp-installed-card-cost-v1" ||
    quote.assumption !== "after_full_activation_costs_before_effect" ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== action.expiresAtStateVersion ||
    quote.sourceCardId !== action.source ||
    quote.sacrificedCardId !== costs[0] ||
    quote.sacrificedCardId !== action.payload?.sacrificeCardId ||
    !quote.sourceServerId ||
    !quote.removedInstalledCardIds.includes(quote.sacrificedCardId) ||
    quote.targets.some(
      (t) =>
        !t.cardId ||
        quote.removedInstalledCardIds.includes(t.cardId) ||
        (t.advancementRequirement !== undefined &&
          (!Number.isSafeInteger(t.advancementRequirement) ||
            t.advancementRequirement < 0)),
    ) ||
    quote.targets.map((t) => t.cardId).join(",") !==
      action.payload?.advancementCounterEligibleTargetIds ||
    !Number.isSafeInteger(quote.handLimitBefore) ||
    quote.handLimitBefore < 0 ||
    (quote.handLimitAfter !== null &&
      (!Number.isSafeInteger(quote.handLimitAfter) || quote.handLimitAfter < 0))
  )
    throw Error("installed_card_cost_quote_binding_invalid");
  return quote;
}
