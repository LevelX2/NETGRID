import type { useTranslations } from "use-intl/react";
import {
  matchCardPoolIncludes,
  matchCardPoolSetIds,
  cardSetDisplayName,
  type ApiMatchCardPool,
  type CorpAiVariant,
  type ApiMatchStatus,
  type ApiPlayerClockConfig,
} from "@netgrid/shared";
export {
  matchCardPoolIncludes,
  matchCardPoolSetIds,
  cardSetDisplayName,
  matchCardPoolFromSelection,
} from "@netgrid/shared";
import { cardSetAiReadinessData as readinessData } from "@netgrid/runtime-data/card-set-ai-readiness";

export type PlayMode = "human_vs_human" | "human_vs_ai" | "ai_vs_ai";
export type HumanSideSelection = "runner" | "corp" | "random";
export type HumanAiSideSelection = "runner" | "corp" | "random";
export type TechnicalMatchMode =
  | "human_vs_human"
  | "human_runner_vs_corp_ai"
  | "human_corp_vs_runner_ai"
  | "ai_vs_ai";
export type MatchFormatSelection =
  | "rules_match"
  | "two_game_side_swap"
  | "fixed_pairing_repeat";
export const MATCH_FORMAT_OPTIONS = [
  "fixed_pairing_repeat",
  "two_game_side_swap",
] as const satisfies readonly MatchFormatSelection[];
export const MATCH_SERIES_GAMES_OPTIONS = [2, 3, 4, 5, 6] as const;
export type MatchStartSeriesGames = (typeof MATCH_SERIES_GAMES_OPTIONS)[number];
export type MatchCardPoolSelection = ApiMatchCardPool;
export type AiDeckPolicySelection =
  | "selected"
  | "fixed"
  | "seeded_random"
  | "same_as_participant_a";

export function isAiDeckPolicyAvailable(
  policy: AiDeckPolicySelection,
  cardPool: MatchCardPoolSelection,
): boolean {
  if (!matchCardPoolIncludes(cardPool, "proteus")) return true;
  const stage =
    policy === "fixed" || policy === "seeded_random"
      ? "default_pool_ready"
      : "selected_ai_playtest_ready";
  return (
    readinessData.sets.find((entry) => entry.setId === "proteus")?.stages[stage]
      .ready === true
  );
}

export type DerivedMatchStart = {
  requestedPlayMode: PlayMode;
  technicalMode?: TechnicalMatchMode;
  hostSide: HumanSideSelection;
  hasAiOpponent: boolean;
  createRequest:
    | { mode: "human_vs_human"; hostSide: HumanSideSelection }
    | {
        playMode: "human_vs_ai";
        humanSide: HumanAiSideSelection;
        corpAiVariant?: CorpAiVariant;
        hideAiDeck?: true;
        hostSide: HumanSideSelection;
      }
    | { mode: "ai_vs_ai"; hostSide: "runner"; corpAiVariant: CorpAiVariant };
};

export function canPlayAgainstCorpAi(
  playMode: PlayMode,
  humanSide: HumanAiSideSelection,
  format: MatchFormatSelection,
) {
  return (
    playMode === "ai_vs_ai" ||
    (playMode === "human_vs_ai" &&
      (humanSide !== "corp" || format === "two_game_side_swap"))
  );
}

export function deriveMatchStart(input: {
  matchFormat?: MatchFormatSelection;
  corpAiVariant?: CorpAiVariant;
  hideAiDeck?: boolean;
  playMode: PlayMode;
  humanSideSelection: HumanSideSelection;
  humanAiSideSelection: HumanAiSideSelection;
}): DerivedMatchStart {
  const corpAiVariant = input.corpAiVariant ?? "oldboy";
  if (input.playMode === "ai_vs_ai") {
    return {
      requestedPlayMode: "ai_vs_ai",
      technicalMode: "ai_vs_ai",
      hostSide: "runner",
      hasAiOpponent: true,
      createRequest: { mode: "ai_vs_ai", hostSide: "runner", corpAiVariant },
    };
  }

  if (input.playMode === "human_vs_ai") {
    const technicalMode =
      input.humanAiSideSelection === "runner"
        ? "human_runner_vs_corp_ai"
        : input.humanAiSideSelection === "corp"
          ? "human_corp_vs_runner_ai"
          : undefined;
    return {
      requestedPlayMode: "human_vs_ai",
      ...(technicalMode ? { technicalMode } : {}),
      hostSide: input.humanAiSideSelection,
      hasAiOpponent: true,
      createRequest: {
        playMode: "human_vs_ai",
        humanSide: input.humanAiSideSelection,
        ...(input.hideAiDeck && { hideAiDeck: true as const }),
        ...(canPlayAgainstCorpAi(
          input.playMode,
          input.humanAiSideSelection,
          input.matchFormat ?? "rules_match",
        )
          ? { corpAiVariant }
          : {}),
        hostSide: input.humanAiSideSelection,
      },
    };
  }

  return {
    requestedPlayMode: "human_vs_human",
    technicalMode: "human_vs_human",
    hostSide: input.humanSideSelection,
    hasAiOpponent: false,
    createRequest: {
      mode: "human_vs_human",
      hostSide: input.humanSideSelection,
    },
  };
}

export function playModeLabel(mode: PlayMode): string {
  if (mode === "human_vs_human") return "Mensch gegen Mensch · privater Link";
  if (mode === "human_vs_ai") return "Mensch gegen Computer";
  return "Computer gegen Computer · Simulation";
}

export function playModeCardLabel(mode: PlayMode): {
  title: string;
  description: string;
} {
  if (mode === "human_vs_human")
    return { title: "Mensch gegen Mensch", description: "Zwei Menschen per Link" };
  if (mode === "human_vs_ai")
    return {
      title: "Mensch gegen Computer",
      description: "Schnelles Spiel gegen einen Computergegner",
    };
  return {
    title: "Computer gegen Computer",
    description: "Computer gegen Computer zum Beobachten und Testen",
  };
}

export function matchFormatCardLabel(format: MatchFormatSelection): {
  title: string;
  description: string;
} {
  if (format === "two_game_side_swap")
    return {
      title: "Seitenwechsel",
      description: "2–6 Spiele mit wechselnden Seiten",
    };
  if (format === "fixed_pairing_repeat")
    return {
      title: "Feste Seiten",
      description: "1–6 Spiele mit gleichen Seiten und Decks",
    };
  return { title: "Einzelspiel", description: "7 Agendapunkte, ein Spiel" };
}

export function matchCardPoolCardLabel(cardPool: MatchCardPoolSelection): {
  title: string;
  description: string;
} {
  const sets = matchCardPoolSetIds(cardPool).map((id) =>
    cardSetDisplayName(id, "de"),
  );
  return {
    title: sets.length === 1 ? `Nur ${sets[0]}` : sets.join(" & "),
    description:
      sets.length === 1
        ? `Nur Karten aus ${sets[0]} werden zugelassen`
        : "Nur Karten aus den gewählten Sets werden zugelassen",
  };
}

export function matchCardPoolSummaryLabel(
  cardPool: MatchCardPoolSelection | undefined,
): string {
  return `Kartenpool: ${cardPool && cardPool !== "originalset" ? matchCardPoolCardLabel(cardPool).title : "nur Originalset"}`;
}

export function parseJoinLinkInput(
  input: string,
): { matchId: string; joinToken: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed, "http://netgrid.local");
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const matchId = url.searchParams.get("matchId")?.trim();
    const joinToken = url.searchParams.get("joinToken")?.trim();
    if (!matchId || !joinToken) return null;
    return { matchId, joinToken };
  } catch {
    return null;
  }
}

export function matchStartSummary(input: {
  playMode: PlayMode;
  matchFormat: MatchFormatSelection;
  seriesGamesPlanned?: MatchStartSeriesGames;
  matchCardPool?: MatchCardPoolSelection;
  humanSideSelection: HumanSideSelection;
  humanAiSideSelection: HumanAiSideSelection;
  aiDeckPolicy?: AiDeckPolicySelection;
  testSetupMode?: boolean;
}): string[] {
  const playMode = playModeCardLabel(input.playMode).title;
  const format =
    input.matchFormat === "two_game_side_swap"
      ? `Seitenwechsel · ${input.seriesGamesPlanned ?? 2} Spiele`
      : input.matchFormat === "fixed_pairing_repeat"
        ? `Feste Seiten · ${input.seriesGamesPlanned ?? 2} Spiele`
        : "Einzelspiel bis 7 Agendapunkte";
  const cardPool = matchCardPoolSummaryLabel(input.matchCardPool);
  const side =
    input.playMode === "human_vs_human"
      ? input.humanSideSelection === "random"
        ? "Seite wird ausgelost"
        : `Du startest als ${input.humanSideSelection === "runner" ? "Runner" : "Korp"}`
      : input.playMode === "human_vs_ai"
        ? input.humanAiSideSelection === "random"
          ? "Deine Seite wird ausgelost"
          : `Du spielst ${input.humanAiSideSelection === "runner" ? "Runner" : "Korp"}`
        : "Computer gegen Computer";
  const deckPolicy =
    input.playMode === "human_vs_human"
      ? input.testSetupMode
        ? "Testkonstellation mit beiden Deckpaaren"
        : "Teilnehmer B wählt Decks beim Beitritt"
      : input.playMode === "human_vs_ai"
        ? input.aiDeckPolicy === "fixed"
          ? "Computer-Decks: Standard"
          : input.aiDeckPolicy === "seeded_random"
            ? "Computer-Decks: deterministisch zufällig"
            : input.aiDeckPolicy === "same_as_participant_a"
              ? "Der Computer nutzt dieselben Decks wie du."
              : "Computer-Decks: ausgewählt"
        : input.aiDeckPolicy === "seeded_random"
          ? "Simulationsdecks: deterministisch zufällig"
          : input.aiDeckPolicy === "fixed"
            ? "Simulationsdecks: Standard"
            : input.aiDeckPolicy === "same_as_participant_a"
              ? "Simulationsdecks: wie erste Auswahl"
              : "Simulationsdecks: ausgewählt";
  return [playMode, side, format, cardPool, deckPolicy];
}

export function matchStartLobbyBlocksSetup(
  status: ApiMatchStatus | undefined,
): boolean {
  return (
    status === "pending" ||
    status === "waiting_for_runner" ||
    status === "waiting_for_corp" ||
    status === "waiting_for_joiner_decks" ||
    status === "ready_check" ||
    status === "countdown"
  );
}

export function matchStartPlayerClockLabel(
  clock: ApiPlayerClockConfig | undefined,
  t: ReturnType<typeof useTranslations<"MatchStart.lobby">>,
): string {
  if (!clock || clock.mode === "none") return t("noPlayerTime");
  if (!clock.startingTimeMs) return t("playerTimeActive");
  const minutes = Math.round(clock.startingTimeMs / 60_000);
  if (!clock.gracePeriodMs) return t("playerTimeMinutes", { minutes });
  const key =
    clock.graceReset === "action" ? "playerTimePerAction" : "playerTimeOnChange";
  return t(key, { minutes, seconds: Math.round(clock.gracePeriodMs / 1000) });
}

export function sideSelectionLabel(selection: HumanSideSelection): string {
  if (selection === "random") return "Auslosen";
  return selection === "runner" ? "Ich spiele Runner" : "Ich spiele Korp";
}

export function humanAiSideLabel(selection: HumanAiSideSelection): string {
  if (selection === "random") return "Auslosen";
  return selection === "runner" ? "Runner" : "Korp";
}
