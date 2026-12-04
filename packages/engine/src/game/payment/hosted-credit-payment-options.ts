import type { CardInstanceId, GameState } from "@netgrid/shared";
import { hostedPaymentCredits } from "../run/run-duration-payment";

export type HostedCreditPayment = {
  sourceCardId: CardInstanceId;
  amount: number;
};

export function enumerateHostedCreditPayments(
  state: GameState,
  sources: CardInstanceId[],
  totalCost: number,
  nonOptionalCredits: number,
): HostedCreditPayment[][] {
  const results: HostedCreditPayment[][] = [];
  const current: HostedCreditPayment[] = [];

  const visit = (index: number, spent: number): void => {
    if (spent > totalCost) return;
    if (index >= sources.length) {
      if (totalCost - spent <= nonOptionalCredits)
        results.push(current.map((entry) => ({ ...entry })));
      return;
    }
    const sourceCardId = sources[index]!;
    const max = Math.min(
      hostedPaymentCredits(state, sourceCardId),
      totalCost - spent,
    );
    for (let amount = 0; amount <= max; amount += 1) {
      current.push({ sourceCardId, amount });
      visit(index + 1, spent + amount);
      current.pop();
    }
  };

  visit(0, 0);
  return results.sort((left, right) => {
    const totalDelta = totalSourceCredits(left) - totalSourceCredits(right);
    if (totalDelta !== 0) return totalDelta;
    return amountSignature(left).localeCompare(amountSignature(right));
  });
}

function totalSourceCredits(payments: HostedCreditPayment[]): number {
  return payments.reduce((sum, payment) => sum + payment.amount, 0);
}
function amountSignature(payments: HostedCreditPayment[]): string {
  return payments.map((payment) => String(payment.amount)).join(",");
}
