import type {
  ApiLobbyPayload,
  ApiMatchStartLobbyPayload,
  ApiSeriesResultSummary,
  Side,
  Winner,
} from "@netgrid/shared";
import { formatAppDateTime } from "../../i18n/format";
import { DEFAULT_APP_LOCALE, type AppLocale } from "../../i18n/locale";

type MatchFormat = string;
type MatchStatus = string;
type LifecycleResultSummary = {
  reason?: string;
  winner?: Winner;
  runnerAgendaPoints?: number;
  corpAgendaPoints?: number;
};
type SeriesResultSummary = ApiSeriesResultSummary;
type MatchStartLobby = ApiMatchStartLobbyPayload;
type LobbyClientPayload = ApiLobbyPayload;

export function matchFormatLabel(
  format: MatchFormat,
  seriesGamesPlanned?: number,
): string {
  if (format === "single_game") return "Einzelspiel";
  if (format === "quick_match") return "Schnellspiel";
  if (format === "two_game_side_swap")
    return seriesGamesPlanned
      ? `Seitenwechsel · ${seriesGamesPlanned} Spiele`
      : "Seitenwechsel";
  if (format === "fixed_pairing_repeat")
    return seriesGamesPlanned
      ? `Feste Seiten · ${seriesGamesPlanned} Spiele`
      : "Feste Seiten";
  return "Einzelspiel";
}

export function resultReasonLabel(reason: string, winner?: Winner): string {
  switch (reason) {
    case "agenda_points":
      return winner === "runner"
        ? "Runner erreicht Agenda-Zielwert"
        : "Korp erreicht Agenda-Zielwert";
    case "flatline":
      return "Runner flatlined";
    case "corp_deck_empty":
      return "Korp kann nicht mehr ziehen";
    case "card_effect":
      return "Karteneffekt";
    case "forfeit":
      return "Aufgabe";
    case "action_limit_reached":
      return "Aktionslimit erreicht";
    default:
      return reason;
  }
}

export function terminalLobbyTitle(
  status: MatchStatus,
  result?: LifecycleResultSummary,
): string {
  if (status === "cancelled") return "Partie abgebrochen";
  if (status === "forfeited")
    return result?.winner
      ? `${result.winner === "runner" ? "Runner" : "Korp"} gewinnt durch Aufgabe`
      : "Partie aufgegeben";
  if (status === "finished")
    return result?.winner
      ? `${result.winner === "runner" ? "Runner" : "Korp"} gewinnt`
      : "Partie beendet";
  if (status === "expired") return "Partie abgelaufen";
  if (status === "abandoned") return "Partie verlassen";
  return "Partie nicht mehr aktiv";
}

export function terminalLobbyMessage(
  status: MatchStatus,
  result?: LifecycleResultSummary,
): string {
  if (result?.reason)
    return `${resultReasonLabel(result.reason, result.winner)} · Endstand Runner ${result.runnerAgendaPoints ?? "-"} / Korp ${result.corpAgendaPoints ?? "-"}.`;
  if (status === "cancelled") return "Die Lobby wurde vor Spielstart beendet.";
  if (status === "expired")
    return "Die Lobby ist abgelaufen und kann nicht mehr betreten werden.";
  if (status === "abandoned") return "Die Gegenseite hat die Lobby verlassen.";
  return "Diese Partie kann nicht fortgesetzt werden.";
}

export function isInvalidatingTerminalStatus(status: MatchStatus): boolean {
  return (
    status === "cancelled" || status === "expired" || status === "abandoned"
  );
}

export function seriesStatusText(
  series: SeriesResultSummary,
  viewerLabel = "Du",
  opponentLabel = "Gegenseite",
): string {
  const wins = `${viewerLabel}: ${series.viewerWins} · ${opponentLabel}: ${series.opponentWins}`;
  if (series.status === "abandoned") return `Serie ohne Gesamtsieger beendet. ${wins}`;
  if (series.status === "finished") {
    if (series.viewerSeriesOutcome === "won") return `Serie gewonnen. ${wins}`;
    if (series.viewerSeriesOutcome === "lost") return `Serie verloren. ${wins}`;
    return `Serie unentschieden. ${wins}`;
  }
  return `Serie läuft. ${wins}`;
}

export function playerSlotForSide(
  lobby: MatchStartLobby,
  side: Side,
): "player_a" | "player_b" {
  return lobby.sideAssignment.runnerPlayer === "player_a" && side === "runner"
    ? "player_a"
    : lobby.sideAssignment.corpPlayer === "player_a" && side === "corp"
      ? "player_a"
      : "player_b";
}

export function startLobbySideHeadline(lobby: LobbyClientPayload): string {
  if (lobby.startLobby?.sideAssignmentMode === "random_pending")
    return "Seite wird beim Start ausgelost";
  return `Du startest als ${lobby.side === "runner" ? "Runner" : "Korp"}`;
}

export function formatLobbyTime(
  value: string | undefined,
  locale: AppLocale = DEFAULT_APP_LOCALE,
): string {
  if (!value) return "";
  return formatAppDateTime(value, locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function shortMatchId(matchId: string): string {
  const normalized = matchId.replace(/^match_/, "");
  return normalized.length > 10 ? normalized.slice(0, 10) : normalized;
}

export function openMatchAgeLabel(ageSeconds: number): string {
  if (!Number.isFinite(ageSeconds) || ageSeconds < 0) return "gerade erstellt";
  if (ageSeconds < 60) return `${ageSeconds}s`;
  const minutes = Math.floor(ageSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h`;
}
