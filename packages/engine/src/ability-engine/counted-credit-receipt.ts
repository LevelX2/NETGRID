import type { CountedCreditEffect } from "@netgrid/cards/engine";
import type { ResolvedGameEffect } from "@netgrid/shared";

/** Public facts that explain a counted payout in the chronicle. */
export function countedCreditReceipt(
  per: CountedCreditEffect["per"],
  count: number,
): {
  payload?: Record<string, number>;
  effect?: Partial<ResolvedGameEffect>;
} {
  switch (per.of) {
    case "source_advancement_counters":
      return { payload: { advancementCounterCount: count } };
    case "stolen_agenda_advancement_last_runner_turn":
      return { payload: { stolenAgendaAdvancementCountersLastTurn: count } };
    case "corp_agenda_points_scored_last_turn":
      return { effect: { lastCorpScoredPoints: count } };
    case "runner_runs_this_turn":
      return { effect: { runCount: count } };
    default:
      return {};
  }
}
