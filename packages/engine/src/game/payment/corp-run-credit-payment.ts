import type { GameState } from "@netgrid/shared";
import { corpGeneralCreditAvailability } from "./corp-general-credit-availability";
import { spendCredits } from "../state/economy-mutation";

/** One payment owner for live run costs and exact private projections. */
export function spendCorpRunTemporaryCreditsForCurrentRunCost(
  state: GameState,
  amount: number,
): void {
  if (amount <= 0) return;
  if (!state.run) throw new Error("Run-Kosten brauchen einen laufenden Run.");
  spendCorpGeneralCredits(state, amount);
}

/** Trace and run grants are included in the pool and expire in that order. */
export function spendCorpGeneralCredits(
  state: GameState,
  amount: number,
): void {
  if (amount === 0) return;
  if (corpGeneralCreditAvailability(state) < amount)
    throw new Error("Die Korp kann die Kosten nicht bezahlen.");
  const runCredits = state.run?.corpRunTemporaryCredits;
  const traceCredits = state.trace?.corpTemporaryTraceCredits;
  const before = traceCredits?.remaining ?? 0;
  spendCredits(state, "corp", amount);
  if (runCredits) {
    const traceSpent = before - (traceCredits?.remaining ?? 0);
    runCredits.remaining -= Math.min(runCredits.remaining, amount - traceSpent);
  }
}

/** Explicit conditional quote boundary; no fabricated Run or playable action. */
export function spendCorpRunWindowCreditsBeforeRunForQuote(
  state: GameState,
  amount: number,
): void {
  if (
    state.run ||
    state.trace ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    corpGeneralCreditAvailability(state) < amount
  )
    throw Error("conditional_run_window_payment_invalid");
  spendCredits(state, "corp", amount);
}
