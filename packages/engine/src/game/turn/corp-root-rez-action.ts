import { requiresFortReplacementRezWindow } from "./root-rez-timing";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { withHostedCreditReservePreparation } from "../economy/hosted-credit-reserve-quote";
import { quoteCorpRootRezCost } from "../payment";
import {
  corpRootRezCreditOutcomeQuotePayload,
  quoteCorpRootRezCreditOutcome,
} from "../payment/root-rez-credit-outcome";
import { quoteCorpRootRezIceInstallCosts } from "../payment/root-rez-ice-install-cost-quote";
import { buildLegalAction } from "./action-builders";

/** One canonical normal root-rez offer, reusable by effect-owned immediate rez windows. */
export function buildCorpRootRezAction(
  state: GameState,
  cardId: CardInstanceId,
  label: string,
  deps: {
    quote: typeof quoteCorpRootRezCost;
    action: typeof buildLegalAction;
  } = { quote: quoteCorpRootRezCost, action: buildLegalAction },
): LegalAction | undefined {
  const quote = deps.quote(state, cardId);
  const card = state.cardInstances[cardId];
  if (
    !quote.canPay ||
    !card ||
    card.rezzed ||
    requiresFortReplacementRezWindow(card.definitionId)
  )
    return undefined;
  const action = deps.action(
    state,
    "corp",
    "rez_card",
    label,
    cardId,
    quote.costs.map((cost) => ({ ...cost })),
    { ...quote.publicPayload },
  );
  const outcome = quoteCorpRootRezCreditOutcome(
    state,
    cardId,
    action.actionId,
    quote.finalCredits,
  );
  if (outcome)
    action.payload = {
      ...action.payload,
      ...corpRootRezCreditOutcomeQuotePayload(outcome),
    };
  const install = quoteCorpRootRezIceInstallCosts(state, action);
  if (install)
    action.payload = {
      ...action.payload,
      rootRezIceInstallCostQuoteJson: JSON.stringify(install),
    };
  return withHostedCreditReservePreparation(state, action);
}
