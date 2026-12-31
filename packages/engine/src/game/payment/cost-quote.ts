/**
 * ARCH-7 Payment-/CostQuote-Helfer.
 * Keine State-Mutation, keine LegalAction-Erzeugung, keine Action-Ausführung.
 * Revalidation bleibt an Quote gekoppelt; kein Import aus index.ts.
 */
import type {
  CardDefinitionId,
  CardInstanceId,
  Cost,
  LegalAction,
} from "@netgrid/shared";

/** Reads offered integer action costs only; payment and authorization stay with the caller. */
function sumIntegerActionCost(
  legalAction: LegalAction,
  key: "clicks" | "credits",
): number {
  return legalAction.costs.reduce((sum, cost) => {
    const value = cost[key];
    return sum + (Number.isInteger(value) && value ? value : 0);
  }, 0);
}

export function clickCostForAction(legalAction: LegalAction): number {
  return sumIntegerActionCost(legalAction, "clicks");
}

export function creditCostForAction(legalAction: LegalAction): number {
  return sumIntegerActionCost(legalAction, "credits");
}

export type CostPurpose = "corp_rez" | "corp_install";

export type CostModifierQuote = {
  sourceCardInstanceId?: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  label: string;
  amount: number;
  kind: "reduction" | "increase" | "alternate_payment" | "restricted_credit";
};

export type CostQuote = {
  purpose: CostPurpose;
  side: "corp";
  targetCardId: CardInstanceId;
  baseCredits: number;
  finalCredits: number;
  /** Set when finalCredits already contains this variable cost. */
  includedAdditionalCredits?: number;
  costs: Cost[];
  modifiers: CostModifierQuote[];
  canPay: boolean;
  publicPayload: NonNullable<LegalAction["payload"]>;
};

/**
 * Converts an immutable quote into LegalAction costs so action generation and
 * revalidation use the same cost vocabulary.
 */
export function costQuoteToLegalActionCosts(quote: CostQuote): Cost[] {
  return quote.costs.map((cost) => ({ ...cost }));
}

export function costQuotePublicPayload(
  quote: CostQuote,
): NonNullable<LegalAction["payload"]> {
  return { ...quote.publicPayload };
}
