import type {
  ApiGameResultReason,
  GameEndReason,
  GameState,
  Side,
} from "@netgrid/shared";

/** A new engine end reason must name its public result here to compile. */
const RESULT_REASON_BY_GAME_END: Record<
  Exclude<GameEndReason, "unknown">,
  ApiGameResultReason
> = {
  agenda_points: "agenda_points",
  bad_publicity_7: "bad_publicity_7",
  corp_deck_empty: "corp_deck_empty",
  flatline: "flatline",
  card_effect: "card_effect",
  obligation_debt_unpaid: "card_effect",
  nevinyrral_left_play: "card_effect",
};

export function gameResultReason(
  state: Pick<GameState, "gameEndReason">,
  winner: Side | "draw",
  runnerAgendaPoints: number,
  corpAgendaPoints: number,
  agendaPointsToWin: number,
): ApiGameResultReason {
  if (winner === "draw") return "draw";
  if (state.gameEndReason && state.gameEndReason !== "unknown")
    return RESULT_REASON_BY_GAME_END[state.gameEndReason];
  if (
    runnerAgendaPoints >= agendaPointsToWin ||
    corpAgendaPoints >= agendaPointsToWin
  )
    return "agenda_points";
  return "unknown";
}
