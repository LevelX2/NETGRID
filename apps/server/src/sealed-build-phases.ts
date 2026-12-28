import { isCorpAiVariant } from "@netgrid/shared";
import type { DatabaseSync } from "node:sqlite";
import type {
  DeckSide,
  SealedBuildSettings,
  SealedBuildSettingsRequest,
  SealedPlaySettings,
  SealedRegistrationView,
  DeckSnapshot,
} from "@netgrid/decks";

export type PhaseRegistration = {
  side: DeckSide;
  pool_id: string;
  draft_id: string;
  draft_version: number;
  snapshot_json: string;
};
export type BuildSlot = {
  begun: boolean;
  extension?: number;
  cancel?: boolean;
  postpone?: boolean;
  selected: SealedRegistrationView[];
  registrations: PhaseRegistration[];
};
export type BuildPhase = {
  key: string;
  nextInitialSide?: DeckSide;
  state: "waiting" | "building" | "expired" | "frozen" | "cancelled";
  startedAt?: number;
  deadlineAt?: number;
  slots: [BuildSlot, BuildSlot];
  postponed?: boolean;
  consumed?: boolean;
  nextMatchId?: string;
  /** Only immutable validated server snapshots. Never projected to clients. */
  frozenPair?: { runner: DeckSnapshot; corp: DeckSnapshot };
};
export const SEALED_BUILD_SCHEMA = `
CREATE TABLE IF NOT EXISTS sealed_build_settings (
 id TEXT PRIMARY KEY, settings_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sealed_build_phases (
 session_id TEXT NOT NULL REFERENCES sealed_sessions(session_id) ON DELETE CASCADE,
 phase_key TEXT NOT NULL, phase_json TEXT NOT NULL,
 PRIMARY KEY(session_id,phase_key)
);
`;
export const LEGACY_SEALED_BUILD_SETTINGS: SealedBuildSettings = {
  timing: "async",
  initialMinutes: 30,
  deckChange: false,
  betweenMinutes: 10,
  allowFallback: false,
  matchFormat: "rules_match",
};
/** Canonicalize only legal, explicit choices before fingerprinting the proposal. */
export function normalizeSealedPlaySettings(
  play: SealedPlaySettings,
): SealedPlaySettings {
  const invalid = () => {
    throw Error("sealed_request_invalid");
  };
  if (
    !play ||
    typeof play !== "object" ||
    Array.isArray(play) ||
    Object.keys(play).some(
      (k) =>
        ![
          "traceRulesProfile",
          "playerClock",
          "corpAiVariant",
          "aiTraceMode",
        ].includes(k),
    ) ||
    !["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(
      play.traceRulesProfile,
    ) ||
    (play.corpAiVariant !== undefined &&
      !isCorpAiVariant(play.corpAiVariant)) ||
    (play.aiTraceMode !== undefined &&
      !["off", "detailed"].includes(play.aiTraceMode))
  )
    return invalid();
  const clock = play.playerClock;
  if (!clock || typeof clock !== "object" || Array.isArray(clock))
    return invalid();
  if (clock.mode === "none") {
    if (Object.keys(clock).some((k) => k !== "mode")) return invalid();
  } else if (
    clock.mode !== "player_clock" ||
    Object.keys(clock).some(
      (k) =>
        !["mode", "startingTimeMs", "gracePeriodMs", "graceReset"].includes(k),
    ) ||
    ![5, 10, 15, 20, 30, 45]
      .map((n) => n * 60_000)
      .includes(clock.startingTimeMs) ||
    ![0, 5, 10, 15, 30].map((n) => n * 1000).includes(clock.gracePeriodMs) ||
    !["action", "player_change"].includes(clock.graceReset)
  )
    return invalid();
  return {
    traceRulesProfile: play.traceRulesProfile,
    playerClock:
      clock.mode === "none"
        ? { mode: "none" }
        : {
            mode: "player_clock",
            startingTimeMs: clock.startingTimeMs,
            gracePeriodMs: clock.gracePeriodMs,
            graceReset: clock.graceReset,
          },
    ...(play.corpAiVariant !== undefined
      ? { corpAiVariant: play.corpAiVariant }
      : {}),
    ...(play.aiTraceMode !== undefined
      ? { aiTraceMode: play.aiTraceMode }
      : {}),
  };
}
export function normalizeSealedBuildSettings(
  settings: SealedBuildSettingsRequest,
): SealedBuildSettings {
  if (
    !settings ||
    typeof settings !== "object" ||
    Array.isArray(settings) ||
    Object.keys(settings).some(
      (k) =>
        ![
          "play",
          "timing",
          "initialMinutes",
          "deckChange",
          "betweenMinutes",
          "allowFallback",
          "matchFormat",
          "gamesPlanned",
        ].includes(k),
    ) ||
    !["sync", "async"].includes(settings.timing) ||
    (!(
      settings.play &&
      settings.timing === "async" &&
      settings.initialMinutes === undefined
    ) &&
      ![15, 30, 45, 60, 90].includes(settings.initialMinutes ?? -1)) ||
    (!(
      settings.play &&
      (settings.timing === "async" || !settings.deckChange) &&
      settings.betweenMinutes === undefined
    ) &&
      ![5, 10, 15].includes(settings.betweenMinutes ?? -1)) ||
    typeof settings.deckChange !== "boolean" ||
    (!(
      settings.play &&
      (settings.timing === "async" || !settings.deckChange) &&
      settings.allowFallback === undefined
    ) &&
      typeof settings.allowFallback !== "boolean") ||
    !["rules_match", "two_game_side_swap", "fixed_pairing_repeat"].includes(
      settings.matchFormat,
    ) ||
    (settings.gamesPlanned !== undefined &&
      ![2, 3, 4, 5, 6].includes(settings.gamesPlanned)) ||
    (settings.matchFormat === "rules_match" && settings.deckChange) ||
    (!settings.deckChange && settings.allowFallback)
  )
    throw Error("sealed_request_invalid");
  return {
    ...(settings.play !== undefined
      ? { play: normalizeSealedPlaySettings(settings.play) }
      : {}),
    timing: settings.timing,
    initialMinutes:
      settings.play && settings.timing === "async"
        ? 30
        : settings.initialMinutes!,
    deckChange: settings.deckChange,
    betweenMinutes:
      settings.play && (settings.timing === "async" || !settings.deckChange)
        ? 10
        : settings.betweenMinutes!,
    allowFallback:
      settings.play && (settings.timing === "async" || !settings.deckChange)
        ? false
        : settings.allowFallback!,
    matchFormat: settings.matchFormat,
    ...(settings.matchFormat !== "rules_match"
      ? { gamesPlanned: settings.gamesPlanned ?? 2 }
      : {}),
  };
}
export function readBuildSettings(
  db: DatabaseSync,
  id: string,
): SealedBuildSettings | undefined {
  const row = db
    .prepare("SELECT settings_json FROM sealed_build_settings WHERE id=?")
    .get(id) as { settings_json: string } | undefined;
  return row
    ? (JSON.parse(row.settings_json) as SealedBuildSettings)
    : undefined;
}
export function storeBuildSettings(
  db: DatabaseSync,
  id: string,
  settings: SealedBuildSettings,
) {
  db.prepare("INSERT INTO sealed_build_settings VALUES (?,?)").run(
    id,
    JSON.stringify(settings),
  );
}
export function newPhase(
  key: string,
  settings: SealedBuildSettings,
  nextInitialSide?: DeckSide,
): BuildPhase {
  const slot = (): BuildSlot => ({
    begun: false,
    selected: [],
    registrations: [],
  });
  return {
    key,
    ...(nextInitialSide ? { nextInitialSide } : {}),
    state:
      settings.timing === "sync" && (!key || settings.deckChange)
        ? "waiting"
        : "building",
    slots: [slot(), slot()],
  };
}
export function loadPhase(
  db: DatabaseSync,
  sessionId: string,
  key?: string,
): BuildPhase | undefined {
  const row = (
    key === undefined
      ? db
          .prepare(
            "SELECT phase_json FROM sealed_build_phases WHERE session_id=? ORDER BY rowid DESC LIMIT 1",
          )
          .get(sessionId)
      : db
          .prepare(
            "SELECT phase_json FROM sealed_build_phases WHERE session_id=? AND phase_key=?",
          )
          .get(sessionId, key)
  ) as { phase_json: string } | undefined;
  return row ? (JSON.parse(row.phase_json) as BuildPhase) : undefined;
}
export function allPhases(db: DatabaseSync, sessionId: string): BuildPhase[] {
  return (
    db
      .prepare(
        "SELECT phase_json FROM sealed_build_phases WHERE session_id=? ORDER BY rowid ASC",
      )
      .all(sessionId) as { phase_json: string }[]
  ).map((row) => JSON.parse(row.phase_json) as BuildPhase);
}
export function savePhase(
  db: DatabaseSync,
  sessionId: string,
  phase: BuildPhase,
) {
  db.prepare(
    "INSERT INTO sealed_build_phases VALUES (?,?,?) ON CONFLICT(session_id,phase_key) DO UPDATE SET phase_json=excluded.phase_json",
  ).run(sessionId, phase.key, JSON.stringify(phase));
}
