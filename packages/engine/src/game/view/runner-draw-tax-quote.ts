import type { GameState, LegalAction } from "@netgrid/shared";
import { runnerDrawTaxQuote as quoteOrderedResources } from "../../ability-engine/runner-draw-tax-quote";
import { cloneGameStateForAction } from "../apply-action-state";
import { gainCreditsForCardImplementation } from "../card-implementation/card-effect-credit-gain";
import { spendCredits } from "../state/economy-mutation";
import { payRunnerPrintedAndInstalledCardCosts } from "./runner-installed-card-cost-quote";

export function runnerDrawTaxQuote(state: GameState, action: LegalAction) {
  return quoteOrderedResources(state, action, {
    cloneStateForQuote: cloneGameStateForAction,
    gainCredits: gainCreditsForCardImplementation,
    spendCredits,
    payCosts: (projected, offered) =>
      payRunnerPrintedAndInstalledCardCosts(projected, offered),
  });
}
