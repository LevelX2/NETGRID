import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { costProfileForAction } from "../actions/action-cost-timing";
import { decisionDerivedValue } from "../decision-derived-cache";

type BasicCredit = Readonly<{ clicks: number; gain: number }>;

// Keep native order and identity. Callers still decide which cost proof they need.
export function corpBasicCreditOffers(
  input: AiDecisionInput,
): readonly { action: LegalAction; gain: number }[] {
  return decisionDerivedValue(input, corpBasicCreditOffers, () =>
    input.legalActions.flatMap((action) => {
      if (
        action.side !== "corp" ||
        action.type !== "gain_credit" ||
        action.source !== "basic_action" ||
        action.expiresAtStateVersion !== input.playerView.stateVersion ||
        action.payload?.effectKind !== "gain_credits"
      )
        return [];
      const gain = action.payload.gainCreditsAmount;
      return typeof gain === "number" && Number.isSafeInteger(gain) && gain > 0
        ? [{ action, gain }]
        : [];
    }),
  );
}

export function exactCorpBasicFunding(
  input: AiDecisionInput,
): readonly BasicCredit[] {
  return decisionDerivedValue(input, exactCorpBasicFunding, () =>
    corpBasicCreditOffers(input).flatMap(({ action, gain }) => {
      const costs = costProfileForAction(action);
      if (
        costs.costKnownStatus !== "known" ||
        costs.additionalCosts.length !== 0 ||
        costs.creditCost !== 0 ||
        typeof costs.clickCost !== "number" ||
        !Number.isSafeInteger(costs.clickCost) ||
        costs.clickCost <= 0
      )
        return [];
      return [{ gain, clicks: costs.clickCost }];
    }),
  );
}

// Only the unspent part of the debt applies to the whole sequence of gains.
// A projected payout can leave a different debt on the same input.
export function basicCorpPoolGain(
  terms: BasicCredit,
  remainingClicks: number,
  remainingDebt: number,
): number {
  const count = Math.floor(Math.max(0, remainingClicks) / terms.clicks);
  return settleCorpCreditGainDebt(count * terms.gain, remainingDebt).poolGain;
}
