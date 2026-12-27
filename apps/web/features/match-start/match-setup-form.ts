import { DEFAULT_MATCH_VISIBILITY, DEFAULT_PLAYER_CLOCK_GRACE_RESET, DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import {
  DEFAULT_CORP_SNAPSHOT_ID,
  DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../decks/deck-match-filters";
import type { MatchStartStorageSettings } from "./match-start-storage";
import type { PlayMode } from "./match-start";

export const WEB_AI_LEVELS = {
  runnerDifficulty: "hard",
  corpDifficulty: "hard",
} as const;

export function availablePlayMode(
  selected: PlayMode,
  aiVsAiOpen: boolean,
): PlayMode {
  return selected === "ai_vs_ai" && !aiVsAiOpen ? "human_vs_ai" : selected;
}

/** A partial guest record never inherits fields from the previously active account. */
export function guestMatchSetupSettings(
  stored: Partial<MatchStartStorageSettings> | null,
): MatchStartStorageSettings {
  return {
    visibility: DEFAULT_MATCH_VISIBILITY,
    mode: "host",
    playMode: "human_vs_human",
    humanSideSelection: "random",
    humanAiSideSelection: "random",
    matchFormat: "rules_match",
    rulesFormatId: DEFAULT_RULES_FORMAT,
    seriesGamesPlanned: 2,
    matchCardPool: "originalset",
    traceRulesProfile: "modern_open",
    aiDeckPolicy: "selected",
    testSetupMode: false,
    countdownSeconds: 3,
    playerClockMode: "none",
    playerClockMinutes: 10,
    playerClockGraceSeconds: 10,
    playerClockGraceReset: DEFAULT_PLAYER_CLOCK_GRACE_RESET,
    runnerDeckSource: "snapshot",
    corpDeckSource: "snapshot",
    participantBRunnerDeckSource: "snapshot",
    participantBCorpDeckSource: "snapshot",
    selectedRunnerSnapshotId: DEFAULT_RUNNER_SNAPSHOT_ID,
    selectedCorpSnapshotId: DEFAULT_CORP_SNAPSHOT_ID,
    selectedParticipantBRunnerSnapshotId: DEFAULT_RUNNER_SNAPSHOT_ID,
    selectedParticipantBCorpSnapshotId: DEFAULT_CORP_SNAPSHOT_ID,
    selectedRunnerLocalDeckId: "",
    selectedCorpLocalDeckId: "",
    selectedParticipantBRunnerLocalDeckId: "",
    selectedParticipantBCorpLocalDeckId: "",
    ...stored,
    ...WEB_AI_LEVELS,
  };
}
