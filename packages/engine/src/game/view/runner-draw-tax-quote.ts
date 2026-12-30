import type { GameState, LegalAction } from "@netgrid/shared";
import {
  runnerDrawTaxQuote as quoteOrderedResources,
  runnerDrawTaxQuoteAfterClosingPrintedPayment,
  type RunnerDrawTaxQuoteDependencies,
} from "../../ability-engine/runner-draw-tax-quote";
import { cloneGameStateForAction } from "../apply-action-state";
import { gainCreditsForCardImplementation } from "../card-implementation/card-effect-credit-gain";
import { spendCredits } from "../state/economy-mutation";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  onPlayCardImplementationClickCost,
  printedCostOnPlayImplementation,
} from "../../ability-engine/card-implementation-runtime-shared";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { makeActionId } from "../turn/action-builders";
import {
  closeRunnerCostPenaltySupportWindowForPayment,
  runnerCostPenaltySupportOriginalActionReady,
} from "../payment/runner-payment-support";
import { payRunnerPrintedAndInstalledCardCosts } from "./runner-installed-card-cost-quote";

/** Native printed play resumes by closing its matching cost window before paying.
 * Only that already payable current offer can quote the same closed-window
 * resource sequence; the ability-engine's other unsupported guards still apply. */
function resumedPrintedDrawPayment(state: GameState, action: LegalAction) {
  const window = state.runnerCostPenaltySupportWindow;
  if (
    !window ||
    window.kind !== "cost" ||
    window.paymentContext !== "runner_pool" ||
    window.prepaidRunContinuation ||
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    action.side !== "runner" ||
    action.type !== "play_event" ||
    action.timingPoint !== state.timingPoint ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.actionId !== window.originalActionId ||
    action.payload?.runnerCostPenaltySupportContinuation !== true ||
    action.payload.runnerCostPenaltySupportWindowId !== window.windowId ||
    action.payload.cardId !== action.source ||
    action.payload.onPlaySourceDisposition !== undefined ||
    !runnerCostPenaltySupportOriginalActionReady(state) ||
    !state.runner.grip.includes(action.source)
  )
    return;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  const ability = definition && printedCostOnPlayImplementation(definition);
  if (
    source?.owner !== "runner" ||
    source.controller !== "runner" ||
    source.zone.side !== "runner" ||
    source.zone.zone !== "grip" ||
    definition?.side !== "runner" ||
    definition.type !== "event" ||
    definition.playCost?.kind !== "fixed" ||
    !ability ||
    (ability.costs !== "printed" &&
      (ability.costs.additionalUnpreventableNetDamage !== undefined ||
        ability.costs.additionalInstalledCardTrash !== undefined))
  )
    return;
  const credits = fixedPlayCostCredits(definition);
  const clicks = onPlayCardImplementationClickCost(ability);
  const cost = action.costs[0];
  if (
    credits <= 0 ||
    window.amountDue !== credits ||
    action.costs.length !== 1 ||
    cost?.credits !== credits ||
    cost.clicks !== clicks ||
    Object.keys(cost).some((key) => key !== "credits" && key !== "clicks") ||
    state.runner.clicks < clicks ||
    makeActionId(
      action.type,
      action.side,
      action.payload,
      action.source,
      action,
      state,
    ) !== action.actionId
  )
    return;
  return credits;
}

export function runnerDrawTaxQuote(state: GameState, action: LegalAction) {
  const resumedCredits = resumedPrintedDrawPayment(state, action);
  const deps: RunnerDrawTaxQuoteDependencies = {
    cloneStateForQuote: cloneGameStateForAction,
    gainCredits: gainCreditsForCardImplementation,
    spendCredits,
    payCosts: (projected, offered) =>
      payRunnerPrintedAndInstalledCardCosts(projected, offered),
  };
  if (resumedCredits !== undefined)
    return runnerDrawTaxQuoteAfterClosingPrintedPayment(
      state,
      action,
      deps,
      (projected, offered) =>
        closeRunnerCostPenaltySupportWindowForPayment(
          projected,
          offered,
          resumedCredits,
        ),
    );
  return quoteOrderedResources(state, action, deps);
}
