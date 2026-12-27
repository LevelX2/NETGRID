import type { PublicMatchEntry } from "../../lib/client-api";
import type { AppLocale } from "../../i18n/locale";

import { configuredServerHttp } from "../../lib/server-endpoint";

export function publicMatchActionLabel(
  status: PublicMatchEntry["status"],
): string {
  if (status === "open") return "Beitreten";
  if (status === "active") return "Zuschauen";
  return "Replay ansehen";
}

export function publicMatchParticipantLabel(entry: PublicMatchEntry): string {
  return (
    [entry.participantNames.runner, entry.participantNames.corp]
      .filter(Boolean)
      .join(" vs ") || "Teilnehmer werden vorbereitet"
  );
}

export function publicMatchTarget(entry: PublicMatchEntry): string | undefined {
  if (entry.status === "active") {
    if (entry.spectatorsAllowed === false) return undefined;
    return `/spectate?matchId=${encodeURIComponent(entry.matchId)}`;
  }
  if (
    entry.status === "finished" &&
    (entry.replayAccess === "view" || entry.replayAccess === "download")
  ) {
    return `/replays?matchId=${encodeURIComponent(entry.matchId)}`;
  }
  return undefined;
}

export function publicGamebookTarget(
  entry: PublicMatchEntry,
  locale: AppLocale,
): string | undefined {
  if (entry.status !== "finished" || entry.replayAccess !== "download")
    return undefined;
  return gamebookDownloadTarget(entry.matchId, locale);
}

export function gamebookDownloadTarget(
  matchId: string,
  locale: AppLocale,
): string {
  return `${configuredServerHttp()}/api/replays/${encodeURIComponent(matchId)}/gamebook?locale=${encodeURIComponent(locale)}`;
}
