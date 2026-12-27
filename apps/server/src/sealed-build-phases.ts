import type { DatabaseSync } from "node:sqlite";
import type {
  DeckSide,
  SealedBuildSettings,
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
export function normalizeSealedBuildSettings(
  settings: SealedBuildSettings,
): SealedBuildSettings {
  if (
    !settings ||
    typeof settings !== "object" ||
    Array.isArray(settings) ||
    Object.keys(settings).some(
      (k) =>
        ![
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
    ![15, 30, 45, 60, 90].includes(settings.initialMinutes) ||
    ![5, 10, 15].includes(settings.betweenMinutes) ||
    typeof settings.deckChange !== "boolean" ||
    typeof settings.allowFallback !== "boolean" ||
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
    timing: settings.timing,
    initialMinutes: settings.initialMinutes,
    deckChange: settings.deckChange,
    betweenMinutes: settings.betweenMinutes,
    allowFallback: settings.allowFallback,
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
