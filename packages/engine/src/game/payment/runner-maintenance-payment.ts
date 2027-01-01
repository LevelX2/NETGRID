import { actionCreditCost } from "../../mechanics/action-cost";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  runnerMaintenancePayment,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import {
  restrictedHostedCreditSourceIds,
  spendHostedPaymentCredits,
} from "../run/run-duration-payment";
import { definitionFor } from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import { makeActionId } from "../turn/action-builders";
import { enumerateHostedCreditPayments } from "./hosted-credit-payment-options";
import { trashEmptyRunnerCreditSources } from "./runner-hosted-credit-lifecycle";

export function expandRunnerMaintenancePayments(
  state: GameState,
  action: LegalAction,
): LegalAction[] {
  const total = actionCreditCost(action);
  const sources = restrictedHostedCreditSourceIds(state, "normal_maintenance");
  if (sources.length === 0 || total === 0)
    return state.runner.credits >= total ? [action] : [];
  return enumerateHostedCreditPayments(
    state,
    sources,
    total,
    state.runner.credits,
  ).map((payments) => {
    const payload = {
      ...action.payload,
      maintenancePaymentSourceIds: sources.join(","),
      maintenancePaymentSourceAmounts: payments.map((p) => p.amount).join(","),
      maintenancePaymentSourceDefinitionIds: sources
        .map((id) => definitionFor(state, id).id)
        .join(","),
      maintenancePaymentHostedCredits: payments.reduce(
        (sum, p) => sum + p.amount,
        0,
      ),
    };
    return {
      ...action,
      payload,
      actionId: makeActionId(
        action.type,
        action.side,
        payload,
        action.source,
        action,
      ),
    };
  });
}

/** Caller has revalidated the complete offer before either click or credit payment. */
export function payRunnerMaintenanceCredits(
  state: GameState,
  action: LegalAction,
  total: number,
) {
  const rewards = [];
  const payment = runnerMaintenancePayment(action);
  spendCredits(state, "runner", payment?.poolCredits ?? total);
  for (const source of payment?.sources ?? []) {
    if (source.amount > 0)
      spendHostedPaymentCredits(state, source.sourceCardId, source.amount);
  }
  for (const { sourceCardId, amount } of payment?.sources ?? []) {
    const card = state.cardInstances[sourceCardId]!;
    const funding = cardImplementationForDefinitionId(
      card.definitionId,
    )?.restrictedHostedCreditSource;
    if (
      funding?.availability === "runner_installed" &&
      funding.drawAfterLastMaintenanceCredit !== undefined &&
      amount > 0 &&
      (card.counters?.[funding.counterType] ?? 0) === 0
    ) {
      if (
        !Number.isSafeInteger(funding.drawAfterLastMaintenanceCredit) ||
        funding.drawAfterLastMaintenanceCredit < 1
      )
        throw Error("maintenance_payment_draw_invalid");
      rewards.push({
        sourceCardId,
        sourceDefinitionId: card.definitionId,
        amount: funding.drawAfterLastMaintenanceCredit,
      });
    }
  }
  // Source loss cannot cancel the already-bound maintenance completion.
  trashEmptyRunnerCreditSources(state, action);
  return rewards;
}
