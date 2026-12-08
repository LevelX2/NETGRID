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
  const spendableCorpCredits = corpGeneralCreditAvailability(state);
  if (spendableCorpCredits < amount)
    throw new Error("Die Korp kann die Run-Kosten nicht bezahlen.");
  const runTemporarySpend = Math.min(
    amount,
    Math.max(0, Math.floor(state.run.corpRunTemporaryCredits?.remaining ?? 0)),
  );
  if (runTemporarySpend > 0 && state.run.corpRunTemporaryCredits)
    state.run.corpRunTemporaryCredits.remaining = Math.max(
      0,
      state.run.corpRunTemporaryCredits.remaining - runTemporarySpend,
    );
  state.corp.credits -= amount;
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
