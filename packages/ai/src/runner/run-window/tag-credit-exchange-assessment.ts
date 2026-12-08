import { basicTagActionCosts } from "@netgrid/engine";
import type { RunnerTagCreditExchangeQuote } from "@netgrid/shared";

/** The current Run and its hand-development preparation share this receipt
 * assessment. Unsupported responses provide no claimed income. */
export function assessTagCreditExchange(
  q: RunnerTagCreditExchangeQuote,
  credits: number,
  clicks: number,
) {
  if (!q.complete || !q.eligible) return;
  const budget = q.budgets.find((b) => b.creditsBefore === credits);
  if (!budget?.complete) return;
  const cleanup = basicTagActionCosts().removeTag;
  return budget.outcomes
    .filter(
      (o) =>
        !o.flatline &&
        o.receivedTags === q.tagAmount &&
        o.gainedCredits > 0 &&
        clicks >= o.tagsAfter * cleanup.clicks &&
        o.creditsAfter >= o.tagsAfter * cleanup.credits &&
        o.creditsAfter - credits > o.receivedTags * cleanup.credits,
    )
    .sort(
      (a, b) =>
        b.handAfter +
        0.5 * b.creditsAfter -
        (a.handAfter + 0.5 * a.creditsAfter),
    )[0];
}
