import type {
  ApiGameResultReason,
  ApiMatchMode,
  ApiPublicMatchListEntry,
  Side,
} from "@netgrid/shared";

import { CORP_AI_VARIANTS, corpBotDisplayName, type CorpAiVariant } from "@netgrid/shared";

import { parsePreferenceObject } from "../settings/preference-storage";

export const PUBLIC_GAMES_FILTERS = [
  "all",
  "open",
  "active",
  "finished",
] as const;
export const PUBLIC_GAMES_STATUSES = ["open", "active", "finished"] as const;
export type PublicGamesStatus = (typeof PUBLIC_GAMES_STATUSES)[number];
const GAME_KINDS = ["all", "human_vs_human", "mixed", "ai_vs_ai"] as const;
export type PublicGamesFilter = (typeof PUBLIC_GAMES_FILTERS)[number];
export type GameKind = (typeof GAME_KINDS)[number];
export type PublicGamesSettings = {
  kind: GameKind;
  filter: PublicGamesFilter;
  collapsedStatuses: PublicGamesStatus[];
};

export function parsePublicGamesSettings(raw: string): PublicGamesSettings {
  const value = parsePreferenceObject(raw);
  const kind = GAME_KINDS.find((item) => item === value.kind);
  const filter = PUBLIC_GAMES_FILTERS.find((item) => item === value.filter);
  const collapsed = value.collapsedStatuses;
  if (!kind || !filter) throw new TypeError("invalid_public_games_settings");
  // Convert the previous session preference once; the compact/detailed choice
  // is superseded by status groups and per-entry details.
  if (collapsed === undefined && (value.viewMode === "compact" || value.viewMode === "detailed"))
    return { kind, filter, collapsedStatuses: filter === "finished" ? [] : ["finished"] };
  if (!Array.isArray(collapsed) ||
      collapsed.some((status) => !PUBLIC_GAMES_STATUSES.some((candidate) => candidate === status)) ||
      new Set(collapsed).size !== collapsed.length)
    throw new TypeError("invalid_public_games_settings");
  return { kind, filter, collapsedStatuses: PUBLIC_GAMES_STATUSES.filter((status) => collapsed.includes(status)) };
}

export type PublicMatchResultScore = {
  agendaPoints: string;
  matchPoints?: string;
};

export type PublicMatchConclusion = {
  kind: ApiGameResultReason;
  label: string;
  compactLabel: string;
};

export type PublicMatchParticipant = {
  side: Side;
  displayName: string;
  isWinner: boolean;
};

const STATUS_PRIORITY: Record<ApiPublicMatchListEntry["status"], number> = {
  open: 0,
  active: 1,
  finished: 2,
};

export function filterAndSortPublicMatches(
  entries: readonly ApiPublicMatchListEntry[],
  filter: PublicGamesFilter,
  kind: GameKind = "all",
): ApiPublicMatchListEntry[] {
  return entries
    .filter((entry) => filter === "all" || entry.status === filter)
    .filter(
      ({ matchMode }) =>
        kind === "all" ||
        (kind === "mixed"
          ? matchMode === "human_runner_vs_corp_ai" ||
            matchMode === "human_corp_vs_runner_ai"
          : matchMode === kind),
    )
    .slice()
    .sort(
      (left, right) =>
        STATUS_PRIORITY[left.status] - STATUS_PRIORITY[right.status] ||
        right.updatedAt.localeCompare(left.updatedAt) ||
        left.matchId.localeCompare(right.matchId),
    );
}

export function publicGamesFilterLabel(filter: PublicGamesFilter): string {
  if (filter === "open") return "Offen";
  if (filter === "active") return "Laufend";
  if (filter === "finished") return "Abgeschlossen";
  return "Alle";
}

export function publicMatchResultScore(
  entry: ApiPublicMatchListEntry,
): PublicMatchResultScore | null {
  if (!entry.result) return null;

  const runnerMatchPoints = entry.result.runner.matchPoints;
  const corpMatchPoints = entry.result.corp.matchPoints;
  const score: PublicMatchResultScore = {
    agendaPoints: `${entry.result.runner.agendaPoints} : ${entry.result.corp.agendaPoints}`,
  };
  return runnerMatchPoints !== undefined && corpMatchPoints !== undefined
    ? {
        ...score,
        matchPoints: `${runnerMatchPoints} : ${corpMatchPoints}`,
      }
    : score;
}

export function publicMatchConclusion(
  entry: ApiPublicMatchListEntry,
): PublicMatchConclusion | null {
  const result = entry.result;
  if (!result) return null;

  if (result.reason === "forfeit" || result.reason === "time_expired") {
    const loserSide =
      result.loserSide ??
      (result.winnerSide === "runner"
        ? "corp"
        : result.winnerSide === "corp"
          ? "runner"
          : undefined);
    const participant = loserSide ? result[loserSide] : undefined;
    const participantName = participant?.displayName.trim();
    const participantLabel = loserSide
      ? `${participantName || sideLabel(loserSide)} (${sideLabel(loserSide)})`
      : undefined;
    const compactParticipantLabel =
      participantName || (loserSide ? sideLabel(loserSide) : undefined);

    if (result.reason === "forfeit") {
      return {
        kind: "forfeit",
        label: participantLabel
          ? `Aufgegeben von ${participantLabel}`
          : "Durch Aufgabe beendet",
        compactLabel: compactParticipantLabel
          ? `Aufgabe: ${compactParticipantLabel}`
          : "Aufgabe",
      };
    }
    return {
      kind: "time_expired",
      label: participantLabel
        ? `Zeit abgelaufen bei ${participantLabel}`
        : "Durch Zeitablauf beendet",
      compactLabel: compactParticipantLabel
        ? `Zeit: ${compactParticipantLabel}`
        : "Zeitablauf",
    };
  }

  const conclusions: Record<
    Exclude<ApiGameResultReason, "forfeit" | "time_expired">,
    PublicMatchConclusion
  > = {
    agenda_points: {
      kind: "agenda_points",
      label: "Sieg durch Agenda-Punkte",
      compactLabel: "Agenda-Sieg",
    },
    flatline: {
      kind: "flatline",
      label: "Sieg durch Flatline des Runners",
      compactLabel: "Flatline",
    },
    corp_deck_empty: {
      kind: "corp_deck_empty",
      label: "Sieg, weil die Korp nicht mehr aus F&E ziehen konnte",
      compactLabel: "F&E leer",
    },
    bad_publicity_7: {
      kind: "bad_publicity_7",
      label: "Sieg durch 7 Bad Publicity der Korp",
      compactLabel: "Bad Publicity",
    },
    card_effect: {
      kind: "card_effect",
      label: "Sieg durch einen Karteneffekt",
      compactLabel: "Karteneffekt",
    },
    draw: {
      kind: "draw",
      label: "Unentschieden",
      compactLabel: "Unentschieden",
    },
    unknown: {
      kind: "unknown",
      label: "Abschlussart unbekannt",
      compactLabel: "Unbekannter Abschluss",
    },
  };
  return conclusions[result.reason];
}

/** Display-only normalization of an already authenticated computer role.
 * Do not infer identity or invent a version from a participant's name. */
export function computerParticipantName(
  side: Side,
  fallback: string,
  provided?: string,
): string {
  const name = provided?.trim();
  if (side === "corp" && name) {
    for (const id of Object.keys(CORP_AI_VARIANTS) as CorpAiVariant[]) {
      const variant = CORP_AI_VARIANTS[id];
      const display = corpBotDisplayName(id);
      // The unversioned label stays unversioned; never invent historic metadata.
      const displayName = display.slice(0, -(variant.version.length + 1));
      if (name === variant.name || name === displayName) return displayName;
      if (name === display || name === `${variant.name} ${variant.version}`) return display;
    }
  }
  return fallback;
}

export function aiParticipantNames(
  mode: ApiMatchMode,
  labels: Record<Side, string>,
  provided: Partial<Record<Side, string>> = {},
): Partial<Record<Side, string>> {
  const corp = () => computerParticipantName("corp", labels.corp, provided.corp);
  const runner = () => computerParticipantName("runner", labels.runner, provided.runner);
  switch (mode) {
    case "human_vs_human":
      return {};
    case "human_runner_vs_corp_ai":
      return { corp: corp() };
    case "human_corp_vs_runner_ai":
      return { runner: runner() };
    case "ai_vs_ai":
      return { corp: corp(), runner: runner() };
  }
}

export function publicMatchParticipants(
  entry: ApiPublicMatchListEntry,
): PublicMatchParticipant[] {
  const authoritativeWinnerSide = publicMatchWinnerSide(entry);
  return (["runner", "corp"] as const).map((side) => ({
    side,
    displayName:
      entry.result?.[side].displayName.trim() ||
      entry.participantNames[side]?.trim() ||
      sideLabel(side),
    isWinner: entry.status === "finished" && authoritativeWinnerSide === side,
  }));
}

export function shouldRefreshPublicGames({
  hasActivePlayerView,
  entryTab,
  activeMatchWorkspace,
}: {
  hasActivePlayerView: boolean;
  entryTab: string;
  activeMatchWorkspace: string;
}): boolean {
  return hasActivePlayerView
    ? activeMatchWorkspace === "games"
    : entryTab === "games";
}

export function canRejoinPublicMatch(
  entry: ApiPublicMatchListEntry,
  rejoinableMatchIds: ReadonlySet<string>,
): boolean {
  return entry.status === "active" && rejoinableMatchIds.has(entry.matchId);
}

function sideLabel(side: "runner" | "corp"): string {
  return side === "runner" ? "Runner" : "Korp";
}

function publicMatchWinnerSide(
  entry: ApiPublicMatchListEntry,
): Side | undefined {
  const result = entry.result;
  if (result) {
    if (result.winner === "draw" || result.reason === "draw") return undefined;
    return result.winnerSide ?? result.winner;
  }
  return entry.winner === "runner" || entry.winner === "corp"
    ? entry.winner
    : undefined;
}
