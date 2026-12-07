import { actionClickCost } from "./action-cost";
import { engineQuoteContractFailure } from "../actions/engine-quote-contract-failure";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { basicTagActionCosts } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentTagCreditExchangeQuote } from "../actions/runner-tag-credit-exchange-quote";
import { assessTagCreditExchange } from "../runner/run-window/tag-credit-exchange-assessment";

/** One independently financed optional receipt is a lower bound. Copies are
 * never blindly added: the actual first-success choices rebind after each tag. */
export function runnerTagCreditRunPayoff(
  input: AiDecisionInput,
  action: LegalAction,
  creditsAfterPath: number,
  hazardFree: boolean,
) {
  if (!hazardFree || input.playerView.run) return 0;
  if (action.type === "start_run") {
    const sources = (input.playerView.own.rig ?? []).filter(
      (c) =>
        c.known &&
        !c.maintenance &&
        c.rezzed !== false &&
        c.definitionId &&
        AI_HINTS_BY_CARD.get(c.definitionId)?.effects?.some(
          (e) => e.tagCreditExchange,
        ),
    );
    if (
      sources.some(
        (c) =>
          !action.runnerTagCreditExchangeRunQuotes?.some(
            (q) => q.sourceCardInstanceId === c.instanceId,
          ),
      )
    )
      throw engineQuoteContractFailure(
        action,
        "Supply the source-bound first-success quotes for every active installed tag-credit exchange.",
      );
  }
  const clicks = input.playerView.own.clicks - actionClickCost(action);
  return Math.max(
    0,
    ...(action.runnerTagCreditExchangeRunQuotes ?? []).map((raw) => {
      const q = currentTagCreditExchangeQuote(action, raw)!;
      if (
        !input.playerView.own.rig?.some(
          (c) =>
            c.instanceId === q.sourceCardInstanceId &&
            c.known &&
            !c.maintenance,
        )
      )
        throw engineQuoteContractFailure(
          action,
          "Bind the optional run income to its current active visible source.",
        );
      const outcome = assessTagCreditExchange(q, creditsAfterPath, clicks);
      if (!outcome) return 0;
      const cleanup = basicTagActionCosts().removeTag;
      return Math.max(
        0,
        outcome.creditsAfter -
          creditsAfterPath -
          q.tagAmount * (cleanup.credits + cleanup.clicks) -
          outcome.damage,
      );
    }),
  );
}
