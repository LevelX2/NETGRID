import type { GameState } from "@netgrid/shared";

/** One payment owner for live run costs and exact private projections. */
export function spendCorpRunTemporaryCreditsForCurrentRunCost(
  state: GameState,
  amount: number,
): void {
  if (amount <= 0) return;
  if (!state.run) throw new Error("Run-Kosten brauchen einen laufenden Run.");
  const installRezReserved = Math.max(
    0,
    Math.floor(state.corpTemporaryInstallRezCredits?.remaining ?? 0),
  );
  const spendableCorpCredits = Math.max(
    0,
    state.corp.credits - installRezReserved,
  );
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
