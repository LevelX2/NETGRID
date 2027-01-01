import { actionCreditCost } from "../../mechanics/action-cost";
import type { CardDefinition, GameState, LegalAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { definitionFor } from "../state/card-server-lookup";
import type { RunnerInstallCreditSpendResult } from "./runner-program-install-payment";

export type RunnerInstallPaymentQuoteOwner = {
  spendRunnerInstallCredits: (
    state: GameState,
    amount: number,
    type: CardDefinition["type"],
    payload?: LegalAction["payload"],
  ) => RunnerInstallCreditSpendResult;
  openRunnerCostPenaltySupportWindow: (
    state: GameState,
    action: LegalAction,
    amount: number,
    type: CardDefinition["type"],
  ) => boolean;
};

/** Immediate pool debit of this exact native route. MU/payment choices stop here;
 * their later payments are quoted again after the Engine continuation. */
export function quoteRunnerInstallPoolCost(
  state: GameState,
  action: LegalAction,
  payment: RunnerInstallPaymentQuoteOwner,
): number {
  const targetId = action.payload?.cardId;
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    typeof targetId !== "string" ||
    !state.cardInstances[targetId]
  )
    throw Error("runner_install_payment_quote_unbound");
  if (
    action.payload?.runnerProgramTrashBeforeInstall === true &&
    action.payload?.runnerProgramTrashBeforeInstallResolved !== true
  )
    return 0;
  const copy = cloneGameStateForAction(state);
  const quote = structuredClone(action);
  const amount = actionCreditCost(quote);
  const type = definitionFor(state, targetId).type;
  return payment.openRunnerCostPenaltySupportWindow(copy, quote, amount, type)
    ? 0
    : payment.spendRunnerInstallCredits(copy, amount, type, quote.payload)
        .normalCreditsSpent;
}
