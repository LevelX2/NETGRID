import { quoteRunnerRunHistoryEndTurnIncome } from "./run-history-end-turn-income";
import type { GameState, LegalAction } from "@netgrid/shared";
import { buildLegalAction } from "./action-builders";
import { basicTagActionCosts } from "./basic-tag-action-costs";

export function buildRunnerGainCreditAction(state: GameState): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "gain_credit",
    "1 Credit nehmen",
    "basic_action",
    [{ clicks: 1 }],
    { gainCreditsAmount: 1 },
  );
}

export function buildRunnerEndTurnAction(state: GameState): LegalAction {
  const payouts = quoteRunnerRunHistoryEndTurnIncome(state);
  return buildLegalAction(
    state,
    "runner",
    "end_turn",
    "Zug beenden",
    "game_rule",
    [],
    payouts.length
      ? {
          runnerRunHistoryEndTurnGainQuote: payouts.reduce(
            (sum, entry) => sum + entry.amount,
            0,
          ),
        }
      : undefined,
  );
}

export function buildRunnerRemoveTagAction(state: GameState): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "remove_tag",
    "Tag entfernen",
    "basic_action",
    [basicTagActionCosts().removeTag],
  );
}
