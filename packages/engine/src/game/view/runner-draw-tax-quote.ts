import type { GameState, LegalAction } from "@netgrid/shared";
import { runnerDrawTaxQuote as quoteOrderedResources } from "../../ability-engine/runner-draw-tax-quote";
import { cloneGameStateForAction } from "../apply-action-state";
import { gainCreditsForCardImplementation } from "../card-implementation/card-effect-credit-gain";
import { payRunnerEventCredits } from "../payment/runner-event-payment";
import { restrictedHostedCredits } from "../run/run-duration-payment";
import { spendClicks, spendCredits } from "../state/economy-mutation";

export function runnerDrawTaxQuote(state: GameState, action: LegalAction) {
  return quoteOrderedResources(state, action, {
    cloneStateForQuote: cloneGameStateForAction,
    gainCredits: gainCreditsForCardImplementation,
    spendCredits,
    payCosts: (projected, _action, cost) => {
      if (
        projected.runner.credits +
          restrictedHostedCredits(projected, "play_events") <
        cost.credits
      )
        return false;
      spendClicks(projected, "runner", cost.clicks);
      payRunnerEventCredits(projected, cost.credits);
      return true;
    },
  });
}
