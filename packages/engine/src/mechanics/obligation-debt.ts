import type { GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { uniqueReplacementRule } from "../card-implementations/registry";

/** The source is trashed on rez. The state keeps only the number of debts. */
export function obligationDebtTerms() {
  const { sourceDefinitionId, rule } = uniqueReplacementRule("obligation_debt");
  return {
    ...rule,
    sourceTitle: CARD_DEFINITIONS_BY_ID[sourceDefinitionId]!.title,
  };
}

export function activeObligationDebtCount(
  state: Pick<GameState, "activeObligationDebtCount">,
): number {
  return Math.max(0, Math.floor(state.activeObligationDebtCount ?? 0));
}

/** Credits the Corp owes at the end of its turn, zero without a debt. */
export function obligationDebtCreditsDue(
  state: Pick<GameState, "activeObligationDebtCount">,
): number {
  const count = activeObligationDebtCount(state);
  return count === 0 ? 0 : count * obligationDebtTerms().endTurnCreditDebt;
}
