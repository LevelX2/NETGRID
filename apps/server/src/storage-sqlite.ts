import { assignedDeckSnapshot } from "./sealed-solo-decks";
import { isDeepStrictEqual } from "node:util";
import {
  ACCOUNT_MATCH_STATUSES,
  RUNNER_BAD_PUBLICITY_RESPONSE,
  isApiMatchCardPool,
  isRunId,
} from "@netgrid/shared";
import { createHash, randomBytes } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, basename, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { reportPerformanceFailure } from "@netgrid/ai/deck-performance-local";
import {
  captureDeckVersions,
  matchPerformanceTarget,
  initializeMatchPerformance,
  saveMeasurement,
  type MatchPerformanceTarget,
} from "./deck-performance";
import type { DeckSnapshot } from "@netgrid/decks";
import { hashState } from "@netgrid/engine";
import { hasHumanAiRegularAction, humanAiPlayerSide } from "./human-ai-interruption";
import {
  isCardDefinitionId,
  isRandomCursor,
  isRandomHistory,
  type RandomPurpose,
  type RandomDomain,
  type RandomDrawRecord,
  type AiDifficulty,
  type CardInstance,
  type GameEvent,
  type GameState,
  type MatchEventId,
} from "@netgrid/shared";
import {
  replayDecisionDebugFromTrace,
  historicalAuditFromTrace,
  unavailableHistoricalAudit,
  type ActionPersistenceLoadInput,
  type AiDecisionTraceRecord,
  type ConnectionPersistenceInput,
  type MatchMode,
  type MatchStatus,
  type MatchStartupReconciliationMetadata,
  type MultiplayerStorage,
  type PublicMatchListCandidate,
  type ResultSnapshotCandidate,
  type StoredMatch,
} from "./multiplayer";
import {
  projectMaintenanceOwnDeckSnapshot,
  type StorageMaintenanceOwnDeckSnapshot,
} from "./maintenance-own-deck-snapshot";
import { needsGripReceipt, type ConnectionGripReceipt } from "./event-projection";
import { SIDE_PAYLOAD_EVENT_TAIL_LIMIT } from "./multiplayer-payload";
import { advancePublicEventHistory, initialPublicEventHistory, isStoredPublicEventHistory, type StoredPublicEventHistory } from "./public-event-history";
import { preserveStoppedSqliteTarget } from "./storage-restore-snapshot";
import {
  INITIAL_STATE_SNAPSHOT_ID,
  isStateSnapshotId,
  type StateSnapshotId,
} from "./state-snapshot-id";

export const SQLITE_STORAGE_SCHEMA_VERSION = 13;
export const SQLITE_STORAGE_FORMAT = "netgrid_multiplayer_sqlite";
export const DEFAULT_SQLITE_STORAGE_PATH =
  "data/runtime/multiplayer/netgrid.sqlite";
export const DEFAULT_STORAGE_BACKUP_DIR = "data/runtime/backups";
export const SQLITE_BUSY_TIMEOUT_MS = 750;
const PUBLIC_MATCH_BACKFILL_META_KEY = "public_match_backfill_v1_completed_at";
const PARTIAL_STATE_SNAPSHOTS = Symbol("partialStateSnapshots");
const CONNECTION_BASELINE = Symbol("connectionPersistenceBaseline");
const MAX_CACHED_ENGINE_JOURNALS = 32;

type StoredMatchWithStorageFlags = StoredMatch & {
  [PARTIAL_STATE_SNAPSHOTS]?: boolean;
  [CONNECTION_BASELINE]?: Pick<
    MatchStateRow,
    "matchVersion" | "stateVersion" | "updatedAt" | "recordJson"
  >;
};

type RecordLoadOptions = {
  includeStateSnapshots?: boolean;
  actionPersistence?: ActionPersistenceLoadInput;
  connection?: boolean;
};

type StoredMatchMetadata = Omit<StoredMatch, "gameState">;

type CurrentStateRow = {
  stateVersion: number | null;
  gameStateJson: string | null;
};

type JournalState = {
  publicEventCount: number;
  engineEventCount: number;
  engineEventGeneration: number;
  actionReceiptCount: number;
  aiDecisionTraceCount: number;
};

type CachedEngineJournal = {
  generation: number;
  events: readonly GameEvent[];
};

type PreparedActionState = {
  stateHash: string;
  gameStateJson: string;
  snapshots: Array<{
    snapshot: StoredMatch["stateSnapshots"][number];
    gameStateJson: string;
  }>;
};

type MatchStateRow = CurrentStateRow & JournalState & {
  matchId: string;
  matchVersion: number;
  recordJson: string;
  updatedAt: string;
};

const SELECT_JOURNAL_STATE = `jc.public_event_count AS publicEventCount,
  jc.engine_event_count AS engineEventCount, jc.action_receipt_count AS actionReceiptCount,
  jc.ai_decision_trace_count AS aiDecisionTraceCount,
  jc.engine_event_generation AS engineEventGeneration`;
const SELECT_MATCH_STATE = `
  SELECT m.match_id AS matchId, m.record_json AS recordJson,
         m.match_version AS matchVersion, m.updated_at AS updatedAt,
         m.state_version AS stateVersion, gs.game_state_json AS gameStateJson,
         ${SELECT_JOURNAL_STATE}
  FROM matches m
  LEFT JOIN game_states gs ON gs.match_id = m.match_id
  LEFT JOIN match_journal_counts jc ON jc.match_id = m.match_id`;

const JOURNAL_TABLES = [
  ["events", "public_event_count"],
  ["engine_events", "engine_event_count"],
  ["action_receipts", "action_receipt_count"],
  ["ai_decision_traces", "ai_decision_trace_count"],
] as const;

type AiDecisionTraceRow = {
  eventId: MatchEventId;
  stateVersion: number;
  matchVersion: number;
  side: "runner" | "corp";
  turn: number;
  decisionIndex: number;
  selectedActionId?: string | null;
  selectedActionType?: string | null;
  planKind?: string | null;
  score?: number | null;
  confidence?: number | null;
  createdAt: string;
  schemaVersion: string;
  traceJson: string;
};

export type StorageKind = "memory" | "sqlite";

export type StorageHealth = {
  ok: true;
  kind: StorageKind;
  schemaVersion?: number;
  storageFormat?: string;
  matchCount?: number;
  database?: string;
  lastMigrationAt?: string;
};

export type SqliteMatchStorageOptions = {
  dbPath: string;
  performanceTarget?: MatchPerformanceTarget;
  performanceReadOnly?: true;
  backupDir?: string;
  initialCleanupPolicy?: {
    enabled: boolean;
    olderThanDays: number;
    vacuumAfter?: boolean;
  };
};

export type BackupManifest = {
  manifestVersion: 1;
  backupId: string;
  createdAt: string;
  release: "V1.0.8";
  storageKind: "sqlite";
  schemaVersion: number;
  source: "default_sqlite" | "configured_sqlite" | "pre_restore_sqlite";
  files: Array<{ name: string; sizeBytes: number; sha256: string }>;
  matchCount?: number;
  reason?:
    | "manual"
    | "pre_update"
    | "pre_restore"
    | "pre_cleanup"
    | "pre_compaction"
    | "pre_optimization";
};

export type StorageMaintenanceParticipant = {
  side: "runner" | "corp";
  displayName: string;
  connected: boolean;
  lastSeenAt: string;
};

export type StorageMaintenanceTableSize = {
  key: string;
  label: string;
  rowCount: number;
  approximatePayloadBytes: number;
};

export type StorageMaintenanceMatchSizes = {
  matchRecordBytes: number;
  gameStateBytes: number;
  eventPayloadBytes: number;
  engineEventBytes: number;
  stateSnapshotBytes: number;
  deckSnapshotBytes: number;
  aiDecisionTraceBytes: number;
  pendingUndoBytes: number;
  startLobbyBytes: number;
  approximateTotalBytes: number;
};

export type StorageMaintenanceMatchEntry = {
  matchId: string;
  status: MatchStatus;
  terminal: boolean;
  mode: MatchMode;
  retentionProtected: boolean;
  retentionProtectedAt?: string;
  matchVersion: number;
  stateVersion?: number;
  stateHash?: string;
  createdAt: string;
  updatedAt: string;
  ageSeconds: number;
  participants: StorageMaintenanceParticipant[];
  eventCount: number;
  snapshotCount: number;
  sizes: StorageMaintenanceMatchSizes;
};

export type StorageMaintenanceMatchFilters = {
  status?: MatchStatus;
  terminal?: boolean;
  olderThanDays?: number;
  largerThanBytes?: number;
  mode?: MatchMode;
  limit?: number;
};

export type StorageMaintenanceCleanupFilters = {
  statuses: MatchStatus[];
  olderThanMinutes: number;
  limit?: number;
  includeProtected?: boolean;
};

export type StorageMaintenanceCleanupPolicyInput = {
  enabled: boolean;
  statuses: MatchStatus[];
  olderThanDays: number;
  limit?: number;
  includeProtected?: boolean;
  vacuumAfter?: boolean;
  createBackup?: boolean;
};

export type StorageMaintenanceCleanupPolicyLastRun = {
  startedAt: string;
  finishedAt: string;
  matchedCount: number;
  deletedCount: number;
  approximateBytes: number;
  backupId?: string;
  backupCreated: boolean;
  skippedReason?: "disabled" | "no_matches";
  errorCode?: string;
};

export type StorageMaintenanceCleanupPolicy =
  StorageMaintenanceCleanupPolicyInput & {
    backendOpsVersion: "Backend 0.5";
    intervalMinutes: 60;
    updatedAt?: string;
    lastRun?: StorageMaintenanceCleanupPolicyLastRun;
  };

export type StorageMaintenanceCleanupPolicyRunResult = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  policy: StorageMaintenanceCleanupPolicy;
  preview?: StorageMaintenanceCleanupPreview;
  applyResult?: StorageMaintenanceCleanupApplyResult;
  skippedReason?: "disabled" | "no_matches";
};

export type StorageMaintenanceCleanupPreview = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  previewId: string;
  filters: StorageMaintenanceCleanupFilters;
  matchCount: number;
  statusCounts: Partial<Record<MatchStatus, number>>;
  approximateBytes: number;
  oldestUpdatedAt?: string;
  newestUpdatedAt?: string;
  matches: StorageMaintenanceMatchEntry[];
  warnings: string[];
};

export type StorageMaintenanceCleanupApplyInput = {
  filters: StorageMaintenanceCleanupFilters;
  previewId: string;
  createBackup?: boolean;
  vacuumAfter?: boolean;
};

export type StorageMaintenanceCleanupApplyResult = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  previewId: string;
  filters: StorageMaintenanceCleanupFilters;
  deletedCount: number;
  deletedMatchIds: string[];
  approximateBytes: number;
  backup?: {
    backupDir: string;
    backupId: string;
    createdAt: string;
  };
  backupCreated: boolean;
  integrityCheck: "ok";
  vacuum: {
    requested: boolean;
    performed: boolean;
  };
  database: {
    beforeBytes: number;
    afterDeleteBytes: number;
    afterVacuumBytes?: number;
  };
};

export type StorageMaintenanceSnapshotCompactionResult = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  backup: {
    backupDir: string;
    backupId: string;
    createdAt: string;
  };
  backupCreated: true;
  matchesScanned: number;
  compactedMatchCount: number;
  recordRowsCompacted: number;
  gameStateRowsCompacted: number;
  stateSnapshotRowsCompacted: number;
  integrityCheck: "ok";
  database: {
    beforeBytes: number;
    afterRewriteBytes: number;
    beforePayloadBytes: number;
    afterPayloadBytes: number;
  };
};

export type StorageMaintenanceOptimizeResult = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  backup: {
    backupDir: string;
    backupId: string;
    createdAt: string;
  };
  backupCreated: true;
  normalizedAiDebugEventRows: number;
  integrityCheck: "ok";
  database: {
    beforeBytes: number;
    afterBytes: number;
    reclaimedBytes: number;
    pageSize: number;
    freelistPagesBefore: number;
    freelistPagesAfter: number;
  };
};

export type StorageMaintenanceSummary = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  database: {
    fileName: string;
    fileSizeBytes: number;
    pageSize: number;
    pageCount: number;
    freelistCount: number;
  };
  schemaVersion: number;
  storageFormat: string;
  matchCount: number;
  terminalCount: number;
  nonTerminalCount: number;
  activeForUpdateCount?: number;
  matchCountsByStatus: Partial<Record<MatchStatus, number>>;
  matchCountsByMode: Partial<Record<MatchMode, number>>;
  oldestMatchCreatedAt?: string;
  newestMatchUpdatedAt?: string;
  tableSizes: StorageMaintenanceTableSize[];
  largestMatches: StorageMaintenanceMatchEntry[];
};

export type StorageMaintenanceMatchDetail = StorageMaintenanceMatchEntry & {
  tableRows: {
    events: number;
    stateSnapshots: number;
    actionReceipts: number;
    undoSnapshots: number;
    pendingUndo: number;
    startLobbies: number;
    deckSnapshotsRedacted: number;
    aiDecisionTraces: number;
  };
  cleanupAssessment: {
    eligibleInReadOnlySlice: false;
    recommendation: "not_active";
    reason: string;
  };
};

export type StorageMaintenanceAiDecisionTraceMatchEntry = {
  matchId: string;
  status: MatchStatus;
  mode: MatchMode;
  aiTraceMode: "summary" | "detailed";
  traceCount: number;
  createdAt: string;
  updatedAt: string;
  firstTraceAt?: string;
  lastTraceAt?: string;
};

export type StorageMaintenanceAiDecisionTraceIndexEntry = {
  matchId: string;
  eventId: MatchEventId;
  stateVersion: number;
  matchVersion: number;
  side: "runner" | "corp";
  turn: number;
  decisionIndex: number;
  selectedActionId?: string;
  selectedActionType?: string;
  planKind?: string;
  score?: number;
  confidence?: number;
  createdAt: string;
  schemaVersion: string;
  meta: Record<string, unknown>;
  auditAvailability: {
    schemaVersion: "netgrid-decision-audit-availability-v1";
    historicalLegalActions: {
      status: "persisted" | "reconstructed" | "unavailable";
      schemaVersion?: string;
      reason?: string;
    };
    engineEvidence: {
      status: "persisted" | "reconstructed" | "unavailable";
      schemaVersion?: string;
      reason?: string;
    };
    analysisSnapshot: {
      status: "persisted" | "reconstructed" | "unavailable";
      schemaVersion?: string;
      reason?: string;
    };
    runAndEncounterProjection: {
      status: "persisted" | "reconstructed" | "unavailable";
      schemaVersion?: string;
      reason?: string;
    };
    checkpointCapture: {
      status: "persisted" | "reconstructed" | "unavailable";
      schemaVersion?: string;
      reason?: string;
    };
  };
};

export type StorageMaintenanceAiDecisionTraceDetail =
  StorageMaintenanceAiDecisionTraceIndexEntry & {
    detail: Record<string, unknown>;
  };

export type StorageMaintenanceMatchAnalysisFilters = {
  side?: "runner" | "corp";
  turn?: number;
  fromDecision?: number;
  toDecision?: number;
  afterEventIndex?: number;
  eventLimit?: number;
  includeEvents?: boolean;
  includeDecisionTraces?: boolean;
  includeBeliefState?: boolean;
  includeOwnDeckSnapshot?: boolean;
};

export type StorageMaintenanceMatchAnalysisEvent = {
  eventId: MatchEventId;
  eventIndex: number;
  stateVersionBefore: number;
  stateVersionAfter: number;
  stateHashAfter: string;
  publicPayload: Record<string, unknown>;
  hiddenInfoBarrier: boolean;
};

export type StorageMaintenanceMatchAnalysisBundle = {
  schemaVersion: "netgrid-match-analysis-bundle-v2";
  schemaVersions: {
    decisionIndex: "netgrid-decision-audit-availability-v1";
    historicalAudit: "ai-decision-historical-audit-v1";
    beliefCapture: "netgrid-ai-belief-capture-v1";
    ownDeckSnapshot: "netgrid-maintenance-own-deck-snapshot-v1";
    checkpointCapture: "netgrid-ai-decision-checkpoint-capture-v2";
  };
  match: {
    matchId: string;
    status: MatchStatus;
    mode: MatchMode;
    matchVersion: number;
    stateVersion?: number;
    stateHash?: string;
    createdAt: string;
    updatedAt: string;
  };
  scope: {
    side?: "runner" | "corp";
    turn?: number;
    fromDecision?: number;
    toDecision?: number;
    afterEventIndex?: number;
    eventLimit?: number;
  };
  events?: StorageMaintenanceMatchAnalysisEvent[];
  decisions: StorageMaintenanceAiDecisionTraceIndexEntry[];
  traces?: StorageMaintenanceAiDecisionTraceDetail[];
  beliefStates?: Array<Record<string, unknown>>;
  ownDeckSnapshot?: StorageMaintenanceOwnDeckSnapshot;
  eventCoverage?: {
    returnedEventCount: number;
    firstEventIndex?: number;
    lastEventIndex?: number;
    firstStateVersion?: number;
    lastStateVersion?: number;
    terminalStateIncluded: boolean;
    eventLimit: number;
    hasMoreEvents: boolean;
    nextAfterEventIndex?: number;
  };
  terminal: {
    isTerminal: boolean;
    status: MatchStatus;
    finalStateVersion?: number;
    finalStateHash?: string;
    resultSnapshot?: StoredMatch["resultSnapshot"];
  };
  diagnostics: {
    warnings: string[];
    unavailableSections: string[];
  };
};

export type StorageMaintenanceDecisionAnalysisSource = {
  trace: StorageMaintenanceAiDecisionTraceDetail;
  snapshot?: {
    snapshotId: StateSnapshotId;
    stateVersion: number;
    matchVersion: number;
    stateHash: string;
    gameStateJson: string;
  };
  surroundingEvents: StorageMaintenanceMatchAnalysisEvent[];
  ownDeckSnapshot: StorageMaintenanceOwnDeckSnapshot;
  checkpointReplayContext?: {
    state: GameState;
    ownDeckSnapshot: DeckSnapshot;
    difficulty: AiDifficulty;
    profileId: string;
    decisionId: string;
    actionNumber: number;
  };
  snapshotIssue?:
    | "snapshot_missing"
    | "snapshot_ambiguous"
    | "snapshot_reference_missing"
    | "snapshot_binding_mismatch";
};

const MATCH_ANALYSIS_EVENT_LIMIT = 500;
const MATCH_ANALYSIS_DECISION_LIMIT = 200;

export class StorageError extends Error {
  constructor(
    readonly code:
      | "storage_corrupt"
      | "storage_config_invalid"
      | "schema_too_new"
      | "schema_missing"
      | "stored_match_invalid"
      | "action_persistence_conflict"
      | "backup_invalid"
      | "backup_checksum_mismatch"
      | "backup_schema_unsupported"
      | "storage_temporarily_unavailable",
    message: string,
  ) {
    super(message);
    this.name = "StorageError";
  }
}

export function configureSqliteConnection(
  database: DatabaseSync,
  options: { enableWal?: boolean } = {},
): void {
  database.exec("PRAGMA foreign_keys = ON");
  database.exec(`PRAGMA busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS}`);
  if (options.enableWal) database.exec("PRAGMA journal_mode = WAL");
}

const ACCOUNT_REGISTRATION_INVITE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS account_verified_emails (
    account_id TEXT PRIMARY KEY REFERENCES accounts(account_id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    verified_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS account_registration_invites (
    invite_id TEXT PRIMARY KEY,
    invite_token_hash TEXT NOT NULL UNIQUE,
    created_by_account_id TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT,
    used_at TEXT,
    revoked_at TEXT,
    admin_note TEXT NOT NULL DEFAULT '',
    redeemed_by_account_id TEXT REFERENCES accounts(account_id) ON DELETE SET NULL
  );
`;

function ensureRegistrationInvites(db: DatabaseSync): void {
  // Upgrade the original 72-hour invitations in place, preserving their hashes.
  // Expired, revoked and consumed links must never be reactivated.
  runSqliteTransaction(db, () => {
    db.exec(ACCOUNT_REGISTRATION_INVITE_SCHEMA);
    const columns = db.prepare("PRAGMA table_info(account_registration_invites)").all();
    if (columns.some(col => col.name === "expires_at" && col.notnull === 1)) {
      db.exec(`ALTER TABLE account_registration_invites ALTER COLUMN expires_at DROP NOT NULL;
        UPDATE account_registration_invites SET expires_at=NULL
        WHERE used_at IS NULL AND revoked_at IS NULL AND julianday(expires_at)>julianday('now');`);
    }
    if (!columns.some(col => col.name === "admin_note"))
      db.exec("ALTER TABLE account_registration_invites ADD COLUMN admin_note TEXT NOT NULL DEFAULT ''");
    if (!columns.some(col => col.name === "redeemed_by_account_id"))
      db.exec("ALTER TABLE account_registration_invites ADD COLUMN redeemed_by_account_id TEXT REFERENCES accounts(account_id) ON DELETE SET NULL");
  });
}

const ACCOUNT_UI_PREFERENCES_SCHEMA = `
  CREATE TABLE IF NOT EXISTS account_ui_preferences (
    account_id TEXT PRIMARY KEY,
    preferences_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
  );
`;

export function openSqliteAccountDatabase(options: {
  dbPath: string;
  backupDir?: string;
}): DatabaseSync {
  const dbPath = resolve(options.dbPath);
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    configureSqliteConnection(db);
    const hasTables = db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1",
      )
      .get();
    if (!hasTables) {
      const initializer = new SqliteMatchStorage({
        dbPath,
        backupDir: options.backupDir ?? join(dirname(dbPath), "backups"),
      });
      initializer.close();
    }
    const metadata = db
      .prepare(
        "SELECT key, value FROM storage_meta WHERE key IN ('storage_format', 'schema_version')",
      )
      .all();
    const values = new Map(metadata.map((row) => [row.key, row.value]));
    // Schema 4 changes only match-state storage. The schema 3 account tables
    // remain usable through a separately configured account connection.
    const version = values.get("schema_version");
    if (
      values.get("storage_format") !== SQLITE_STORAGE_FORMAT ||
      (version !== "3" && version !== String(SQLITE_STORAGE_SCHEMA_VERSION))
    )
      throw new StorageError(
        "schema_missing",
        "Die Kontodatenbank nutzt kein unterstütztes Kontoschema.",
      );
    runSqliteStorageOperation(() => db.exec(ACCOUNT_UI_PREFERENCES_SCHEMA));
    ensureRegistrationInvites(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function runSqliteTransaction<T>(
  database: DatabaseSync,
  work: () => T,
): T {
  let transactionStarted = false;
  try {
    database.exec("BEGIN IMMEDIATE");
    transactionStarted = true;
    const result = work();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    if (transactionStarted) rollbackSqliteTransaction(database);
    throw storageErrorForSqliteFailure(error);
  }
}

export function runSqliteStorageOperation<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw storageErrorForSqliteFailure(error);
  }
}

function runSqliteReadSnapshot<T>(database: DatabaseSync, work: () => T): T {
  let transactionStarted = false;
  try {
    database.exec("BEGIN");
    transactionStarted = true;
    const result = work();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    if (transactionStarted) rollbackSqliteTransaction(database);
    throw storageErrorForSqliteFailure(error);
  }
}

function rollbackSqliteTransaction(database: DatabaseSync): void {
  try {
    database.exec("ROLLBACK");
  } catch {
    // SQLite can already have rolled back after a failed COMMIT.
  }
}

function storageErrorForSqliteFailure(error: unknown): Error {
  if (error instanceof StorageError) return error;
  if (isTransientSqliteLockError(error))
    return new StorageError(
      "storage_temporarily_unavailable",
      "Storage ist wegen eines kurzzeitigen SQLite-Zugriffskonflikts vorübergehend nicht verfügbar.",
    );
  return error instanceof Error
    ? error
    : new Error("SQLite-Storage-Vorgang fehlgeschlagen.");
}

function isTransientSqliteLockError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code =
    "code" in error && typeof error.code === "string" ? error.code : "";
  if (code === "SQLITE_BUSY" || code === "SQLITE_LOCKED") return true;
  const message = error instanceof Error ? error.message : "";
  return (
    /\bSQLITE_(BUSY|LOCKED)\b/.test(message) ||
    /\bdatabase(?: table)? is (?:busy|locked)\b/i.test(message)
  );
}

export class SqliteMatchStorage implements MultiplayerStorage {
  private readonly performanceTarget: MatchPerformanceTarget | undefined;
  private readonly db: DatabaseSync;
  private readonly dbPath: string;
  private readonly backupDir: string;
  private readonly engineJournalCache = new Map<string, CachedEngineJournal>();

  constructor(options: SqliteMatchStorageOptions) {
    this.dbPath = resolve(options.dbPath);
    this.backupDir = resolve(options.backupDir ?? DEFAULT_STORAGE_BACKUP_DIR);
    if (options.performanceReadOnly) {
      this.db = new DatabaseSync(this.dbPath, { readOnly: true });
      this.db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=15000");
      return;
    }
    this.performanceTarget =
      options.performanceTarget ?? matchPerformanceTarget(this.dbPath);
    if (
      this.performanceTarget &&
      resolve(this.performanceTarget.path) === this.dbPath
    )
      throw Error("performance_source_equals_target");
    if (this.performanceTarget) initializeMatchPerformance(this.performanceTarget);
    mkdirSync(dirname(this.dbPath), { recursive: true });
    mkdirSync(this.backupDir, { recursive: true });
    let openedDb: DatabaseSync | undefined;
    try {
      openedDb = new DatabaseSync(this.dbPath);
      this.db = openedDb;
      configureSqliteConnection(this.db);
      this.ensureSchema();
      this.db.exec(`CREATE TABLE IF NOT EXISTS performance_origins (
        match_id TEXT PRIMARY KEY REFERENCES matches(match_id) ON DELETE CASCADE,
        revision TEXT NOT NULL, channel TEXT NOT NULL, purpose TEXT NOT NULL,
        decks TEXT NOT NULL CHECK(json_valid(decks))
      ) STRICT`);
      this.db.exec("PRAGMA journal_mode = WAL");
      this.initializeCleanupPolicy(options.initialCleanupPolicy);
      this.backfillExistingMatchesAsPublic();
    } catch (error) {
      openedDb?.close();
      if (error instanceof StorageError) throw error;
      throw new StorageError(
        "storage_corrupt",
        "Storage konnte nicht geöffnet werden. Bitte aus einem lokalen Backup wiederherstellen.",
      );
    }
  }

  private initializeCleanupPolicy(
    initial: SqliteMatchStorageOptions["initialCleanupPolicy"],
  ): void {
    if (!initial || this.meta("maintenance_cleanup_policy_json") !== undefined)
      return;
    const now = new Date().toISOString();
    const policy = normalizeCleanupPolicy(initial, now);
    this.setMeta(
      "maintenance_cleanup_policy_json",
      JSON.stringify(policy),
      now,
    );
  }

  performanceInventory() {
    return this.db
      .prepare(
        `SELECT match_id AS id, status, state_version AS version,
      state_hash AS hash FROM matches ORDER BY match_id`,
      )
      .all() as Array<{
      id: string;
      status: string;
      version: number | null;
      hash: string | null;
    }>;
  }

  reconcilePerformance(
    matchId: string,
    target: MatchPerformanceTarget,
    explicitRevision?: string,
    interruptionReason?: "maintenance_cleanup",
  ) {
    if (resolve(target.path) === this.dbPath)
      throw Error("performance_source_equals_target");
    const row = this.db
      .prepare(`${SELECT_MATCH_STATE} WHERE m.match_id=?`)
      .get(matchId) as MatchStateRow | undefined;
    if (!row?.gameStateJson) throw Error("performance_match_missing");
    const origin = this.db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='performance_origins'",
      )
      .get()
      ? this.db
          .prepare(
            "SELECT revision,channel,purpose,decks FROM performance_origins WHERE match_id=?",
          )
          .get(matchId)
      : undefined;
    if (
      origin &&
      (origin.channel !== target.channel ||
        (explicitRevision && explicitRevision !== origin.revision))
    )
      throw Error("performance_origin_mismatch");
    const revision = origin?.revision ?? explicitRevision;
    if (
      typeof revision !== "string" ||
      !/^[a-f0-9]{40}(?:\+local-[a-f0-9]{16})?$/.test(revision)
    )
      throw Error("performance_revision_missing");
    const purpose = origin?.purpose ?? "play";
    if (
      purpose !== "play" &&
      purpose !== "training" &&
      purpose !== "reference" &&
      purpose !== "diagnostic"
    )
      throw Error("performance_purpose_invalid");
    const record = JSON.parse(row.recordJson) as StoredMatch;
    record.gameState = decodeStoredGameState(row.gameStateJson);
    const decks = this.db
      .prepare(
        "SELECT private_deck_snapshots_json AS snapshots FROM private_deck_snapshots WHERE match_id=?",
      )
      .get(matchId);
    if (!decks || typeof decks.snapshots !== "string")
      throw Error("performance_decks_missing");
    loadPrivateDeckSnapshots(record,decks.snapshots);
    const binding = this.db
      .prepare("SELECT seed,state_hash,status FROM matches WHERE match_id=?")
      .get(matchId);
    if (
      !binding ||
      record.match.matchId !== matchId ||
      record.gameState.matchId !== matchId ||
      record.gameState.seed !== (binding.seed ?? matchId) ||
      hashState(record.gameState) !== binding.state_hash ||
      binding.status !== record.match.status ||
      record.gameState.stateVersion !== row.stateVersion ||
      row.engineEventCount !== record.gameState.stateVersion + 1
    )
      throw Error("performance_journal_mismatch");
    const versions = origin ? JSON.parse(String(origin.decks)) : undefined;
    if (origin && !versions) throw Error("performance_deck_origin_mismatch");
    // A resumed game keeps its original revision. Never attach the new process's build number.
    return saveMeasurement(
      this,
      record,
      {
        path: target.path,
        channel: target.channel,
        revision,
        purpose,
        ...(target.revision === revision && target.buildNumber
          ? { buildNumber: target.buildNumber }
          : {}),
      },
      versions,
      interruptionReason,
    );
  }

  private measureTerminal(record: StoredMatch) {
    if (
      !this.performanceTarget ||
      !record.gameState ||
      (!record.gameState.stateVersion && !record.resultSnapshot) ||
      !["finished", "forfeited", "abandoned", "cancelled"].includes(
        record.match.status,
      )
    )
      return;
    this.tryMeasureMatch(record.match.matchId);
  }

  // Capture is independent of both match persistence and retention. Explicit
  // reconciliation jobs still receive errors from reconcilePerformance.
  private tryMeasureMatch(
    matchId: string,
    interruptionReason?: "maintenance_cleanup",
  ) {
    try {
      if (!this.performanceTarget)
        throw Error("performance_target_unavailable");
      this.reconcilePerformance(
        matchId,
        this.performanceTarget,
        undefined,
        interruptionReason,
      );
    } catch (error) {
      reportPerformanceFailure(error);
    }
  }

  /** Private, committed branch only. Stream one pre-action state at a time,
   * without hydrating decision traces, receipts or public history. */
  *performanceFrames(matchId: string) {
    const rows = this.db.prepare(`
      SELECT e.event_id AS eventId, e.event_json AS eventJson,
             s.game_state_json AS beforeJson, s.state_hash AS beforeHash
      FROM engine_events e LEFT JOIN state_snapshots s
        ON s.match_id=e.match_id AND s.snapshot_id=2*e.event_index
      WHERE e.match_id=? AND e.event_index>0 ORDER BY e.event_index
    `).iterate(matchId);
    for (const row of rows) {
      if (
        typeof row.beforeJson !== "string" || typeof row.beforeHash !== "string" ||
        typeof row.eventId !== "number" || typeof row.eventJson !== "string"
      )
        throw Error("performance_snapshot_missing");
      yield {
        before: decodeStoredGameState(row.beforeJson),
        beforeHash: row.beforeHash,
        event: decodeStoredEngineEvent({
          eventId: row.eventId, eventJson: row.eventJson,
        }),
      };
    }
  }

  loadPerformanceDeckVersions(matchId: string) {
    if (
      !this.db
        .prepare("SELECT 1 FROM sqlite_schema WHERE name='performance_origins'")
        .get()
    )
      return undefined;
    const row = this.db
      .prepare("SELECT decks FROM performance_origins WHERE match_id=?")
      .get(matchId);
    return row
      ? (JSON.parse(String(row.decks)) as ReturnType<
          typeof captureDeckVersions
        >)
      : undefined;
  }

  async load(
    matchId: string,
    options: { includeStateSnapshots?: boolean } = {},
  ): Promise<StoredMatch | undefined> {
    const row = this.db
      .prepare(`${SELECT_MATCH_STATE} WHERE m.match_id = ?`)
      .get(matchId) as MatchStateRow | undefined;
    if (!row) return undefined;
    return this.hydrateMatchRecord(row, options);
  }

  async loadForAction(
    matchId: string,
    input: ActionPersistenceLoadInput,
  ): Promise<StoredMatch | undefined> {
    const record = runSqliteReadSnapshot(this.db, () => {
      const row = this.db
        .prepare(`${SELECT_MATCH_STATE} WHERE m.match_id = ?`)
        .get(matchId) as MatchStateRow | undefined;
      return row && this.hydrateMatchRecord(row, {
        includeStateSnapshots: false,
        actionPersistence: input,
      });
    });
    const baseline = record?.actionPersistenceBaseline;
    if (record && hasLiveAiJournal(record) && baseline) {
      this.rememberEngineJournal(
        matchId,
        baseline.engineEventGeneration,
        record.gameState.eventLog,
      );
    } else {
      this.engineJournalCache.delete(matchId);
    }
    return record;
  }

  async loadForConnection(matchId: string): Promise<StoredMatch | undefined> {
    const row = this.db
      .prepare(`${SELECT_MATCH_STATE} WHERE m.match_id = ?`)
      .get(matchId) as MatchStateRow | undefined;
    if (!row) return undefined;
    return this.hydrateMatchRecord(row, {
      includeStateSnapshots: false,
      connection: true,
    });
  }

  async saveWindowHoldModes(record: StoredMatchWithStorageFlags): Promise<void> {
    const baseline = record[CONNECTION_BASELINE];
    if (!baseline || !record.windowHoldModes)
      throw new StorageError("stored_match_invalid", "Fehlende Basis der Fensterhalteinstellung.");
    const result = this.db.prepare(
      `UPDATE matches SET record_json = json_set(record_json, '$.windowHoldModes', json(?))
       WHERE match_id = ? AND match_version = ? AND state_version IS ? AND record_json = ?`,
    ).run(JSON.stringify(record.windowHoldModes), record.match.matchId,
      baseline.matchVersion, baseline.stateVersion, baseline.recordJson);
    if (Number(result.changes) !== 1)
      throw new StorageError("action_persistence_conflict", "Veraltete Basis der Fensterhalteinstellung.");
  }

  async saveCardOrders(record: StoredMatchWithStorageFlags): Promise<void> {
    const baseline = record[CONNECTION_BASELINE];
    if (!baseline || !record.cardOrders)
      throw new StorageError(
        "stored_match_invalid",
        "Fehlende Basis der Kartenanordnung.",
      );
    // No activity timestamp, clock, journal, snapshot or game version changes.
    const result = this.db
      .prepare(
        `UPDATE matches SET record_json = json_set(record_json, '$.cardOrders', json(?))
       WHERE match_id = ? AND match_version = ? AND state_version = ? AND record_json = ?`,
      )
      .run(
        JSON.stringify(record.cardOrders),
        record.match.matchId,
        baseline.matchVersion,
        baseline.stateVersion,
        baseline.recordJson,
      );
    if (Number(result.changes) !== 1)
      throw new StorageError(
        "action_persistence_conflict",
        "Veraltete Basis der Kartenanordnung.",
      );
  }

  async saveConnection(
    record: StoredMatchWithStorageFlags,
    input: ConnectionPersistenceInput,
  ): Promise<void> {
    validateStoredMatch(record);
    const baseline = record[CONNECTION_BASELINE];
    const session = record.sessions.find(
      ({ sessionId }) => sessionId === input.sessionId,
    );
    if (!baseline || !session) {
      throw new StorageError(
        "stored_match_invalid",
        "Verbindung benötigt eine gültige Lade-Baseline und Session.",
      );
    }
    const hostChanged = input.kind === "lobby_host";
    const matchChanged = hostChanged || input.kind === "series_pause" || input.kind === "human_ai_presence";
    const lobby = hostChanged || input.kind === "countdown_cancelled" ? record.startLobby : undefined;
    if (input.kind === "countdown_cancelled" && !lobby) {
      throw new StorageError(
        "stored_match_invalid",
        "Ein abgebrochener Countdown benötigt seine Startlobby.",
      );
    }
    const actionState = input.kind === "time_expired"
      ? prepareActionState(record)
      : undefined;

    this.transaction(() => {
      const matchId = record.match.matchId;
      if (actionState) {
        this.saveActionDeltaRecord(record, actionState, baseline);
      } else {
        const { status, matchVersion, updatedAt, playerClock } = record.match;
        const resultSnapshot = record.resultSnapshot;
        const jsonUpdates = [
          ...(matchChanged ? ["'$.match', json(@changedMatch)"] : []),
          "'$.match.status', @status",
          "'$.match.matchVersion', @matchVersion",
          "'$.match.updatedAt', @updatedAt",
          ...(playerClock ? ["'$.match.playerClock', json(@clock)"] : []),
          ...(lobby ? ["'$.startLobby', json(@lobby)"] : []),
          ...(resultSnapshot
            ? ["'$.resultSnapshot', json(COALESCE(record_json -> '$.resultSnapshot', @result))"]
            : []),
        ];
        const updateMatch = this.db.prepare(
          `UPDATE matches SET status = @status, match_version = @matchVersion,
             record_json = json_set(record_json, ${jsonUpdates.join(", ")}), updated_at = @updatedAt
           WHERE match_id = @matchId AND match_version = @expectedMatchVersion
             AND state_version IS @expectedStateVersion AND updated_at = @expectedUpdatedAt`,
        ).run({
          status,
          matchVersion,
          updatedAt,
          matchId,
          expectedMatchVersion: baseline.matchVersion,
          expectedStateVersion: baseline.stateVersion,
          expectedUpdatedAt: baseline.updatedAt,
          ...(playerClock ? { clock: JSON.stringify(playerClock) } : {}),
          ...(matchChanged ? { changedMatch: JSON.stringify(record.match) } : {}),
          ...(lobby ? { lobby: JSON.stringify(lobby) } : {}),
          ...(resultSnapshot ? { result: JSON.stringify(resultSnapshot) } : {}),
        });
        if (Number(updateMatch.changes) !== 1) {
          throw new StorageError(
            "action_persistence_conflict",
            "Matchzustand wurde seit dem Verbindungsload verändert.",
          );
        }
      }
      const update = this.db.prepare(
        "UPDATE sessions SET connected = ?, last_seen_at = ? WHERE match_id = ? AND session_id = ?",
      ).run(session.connected ? 1 : 0, session.lastSeenAt, matchId, session.sessionId);
      if (Number(update.changes) !== 1) {
        throw new StorageError(
          "action_persistence_conflict",
          "Session wurde seit dem Verbindungsload verändert.",
        );
      }

      if (lobby) {
        const updateLobby = this.db.prepare(
          "UPDATE start_lobbies SET start_lobby_json = ? WHERE match_id = ?",
        ).run(JSON.stringify(lobby), matchId);
        if (Number(updateLobby.changes) !== 1) {
          throw new StorageError(
            "action_persistence_conflict",
            "Startlobby wurde seit dem Verbindungsload verändert.",
          );
        }
      }
    });
    if (input.kind === "time_expired") this.measureTerminal(record);
    if (!hasLiveAiJournal(record))
      this.engineJournalCache.delete(record.match.matchId);
  }

  async save(record: StoredMatch): Promise<void> {
    validateStoredMatch(record);
    this.transaction(() => this.saveRecord(record));
    this.measureTerminal(record);
    if (!hasLiveAiJournal(record))
      this.engineJournalCache.delete(record.match.matchId);
  }

  /** First persistence of a frozen Sealed successor. Independent SQLite
   * connections serialize here; neither a retry nor a competing reservation
   * may overwrite sessions, seed, deck snapshots, or a previous replay. The
   * account DB has already reserved the stable ID; predecessor link commits
   * in the same transaction. Account bindings can be recovered against this
   * durable child if the process stops before connecting the account DB. */
  async createSeriesSuccessor(record: StoredMatch): Promise<boolean> {
    validateStoredMatch(record);
    const sealed = record.privateSealedSolo;
    const series = record.match.series;
    if (!sealed || !series?.previousMatchId || series.previousMatchId === record.match.matchId)
      throw new StorageError("stored_match_invalid", "Sealed successor has no valid predecessor.");
    const invalid = () => new StorageError("stored_match_invalid", "Sealed successor binding conflicts with persisted series.");
    const created = this.transaction(() => {
      const predecessor = this.db.prepare("SELECT status,record_json AS recordJson FROM matches WHERE match_id=?").get(series.previousMatchId!) as {status: MatchStatus; recordJson: string} | undefined;
      if (!predecessor || !isTerminalMaintenanceStatus(predecessor.status)) throw invalid();
      const prior = JSON.parse(predecessor.recordJson) as StoredMatchMetadata;
      const precedingSeries = prior.match.series;
      if (prior.privateSealedSolo?.sessionId !== sealed.sessionId ||
          precedingSeries?.seriesId !== series.seriesId || precedingSeries.mode !== series.mode ||
          precedingSeries.gamesPlanned !== series.gamesPlanned ||
          (series.gameNumber !== precedingSeries.gameNumber && series.gameNumber !== precedingSeries.gameNumber + 1) ||
          (precedingSeries.nextMatchId && precedingSeries.nextMatchId !== record.match.matchId)) throw invalid();
      const linkPredecessor = () => {
        if (precedingSeries.nextMatchId === record.match.matchId) return;
        const linked = this.db.prepare(`UPDATE matches SET match_version=match_version+1,
          record_json=json_set(record_json,'$.match.series.nextMatchId',?,'$.match.matchVersion',match_version+1)
          WHERE match_id=? AND json_extract(record_json,'$.match.series.nextMatchId') IS NULL`).run(record.match.matchId,series.previousMatchId!);
        if (Number(linked.changes) !== 1) throw invalid();
      };
      const existing = this.db.prepare("SELECT record_json AS recordJson FROM matches WHERE match_id=?").get(record.match.matchId) as {recordJson: string} | undefined;
      if (existing) {
        const saved = JSON.parse(existing.recordJson) as StoredMatchMetadata;
        const savedSeries=saved.match.series;
        if (!savedSeries || savedSeries.previousMatchId !== series.previousMatchId ||
            savedSeries.seriesId !== series.seriesId ||
            savedSeries.gameNumber !== series.gameNumber ||
            !isDeepStrictEqual(saved.privateSealedSolo, sealed)) throw invalid();
        linkPredecessor();
        return false;
      }
      const competing = this.db.prepare(`SELECT match_id FROM matches
        WHERE json_extract(record_json,'$.privateSealedSolo.sessionId') IS NOT NULL
          AND json_extract(record_json,'$.match.series.previousMatchId') IS NOT NULL
          AND json_extract(record_json,'$.match.series.previousMatchId')=? LIMIT 1`).get(series.previousMatchId!);
      if (competing || precedingSeries.status === "finished" || precedingSeries.status === "abandoned") throw invalid();
      this.saveRecord(record);
      linkPredecessor();
      return true;
    });
    if (created) this.measureTerminal(record);
    return created;
  }

  async saveActionDelta(record: StoredMatch): Promise<void> {
    validateStoredMatch(record);
    if (!record.actionPersistenceBaseline) {
      throw new StorageError(
        "stored_match_invalid",
        "Delta-Persistenz benötigt eine verifizierte Lade-Baseline.",
      );
    }
    const actionState = prepareActionState(record);
    this.transaction(() => this.saveActionDeltaRecord(record, actionState));
    this.measureTerminal(record);
    if (!hasLiveAiJournal(record))
      this.engineJournalCache.delete(record.match.matchId);
  }

  async list(): Promise<StoredMatch[]> {
    const rows = this.db
      .prepare(`${SELECT_MATCH_STATE} ORDER BY m.created_at ASC`)
      .all() as MatchStateRow[];
    return rows.map((row) => this.hydrateMatchRecord(row));
  }

  async listStartupReconciliationMetadata(
    matchIds: readonly string[],
  ): Promise<MatchStartupReconciliationMetadata[]> {
    const ids = [...new Set(matchIds)];
    if (ids.length === 0) return [];
    const placeholders = ids.map(() => "?").join(", ");
    const rows = this.db
      .prepare(
        `SELECT match_id AS matchId, status, state_version AS stateVersion,
                updated_at AS updatedAt,
                json_extract(record_json, '$.match.series.nextMatchId') AS seriesNextMatchId
           FROM matches
          WHERE match_id IN (${placeholders})`,
      )
      .all(...ids) as Array<{
      matchId: string;
      status: MatchStatus;
      stateVersion: number | null;
      updatedAt: string;
      seriesNextMatchId: string | null;
    }>;
    return rows.map((row) => ({
      matchId: row.matchId,
      status: row.status,
      ...(typeof row.stateVersion === "number"
        ? { stateVersion: Number(row.stateVersion) }
        : {}),
      updatedAt: row.updatedAt,
      ...(row.seriesNextMatchId
        ? { seriesNextMatchId: row.seriesNextMatchId }
        : {}),
    }));
  }

  async listHumanAiPresenceMatches(): Promise<string[]> {
    const rows = this.db.prepare(
      `SELECT match_id AS matchId FROM matches
        WHERE status = 'active' AND mode IN ('human_runner_vs_corp_ai', 'human_corp_vs_runner_ai', 'human_vs_human')`,
    ).all() as { matchId: string }[];
    return rows.map(({ matchId }) => matchId);
  }

  async listSeriesIntermissions() {
    return this.db.prepare(
      `SELECT match_id AS matchId,
              json_extract(record_json, '$.match.series.offlineDeadline') AS deadline
         FROM matches
        WHERE mode = 'human_vs_human' AND status IN ('finished', 'forfeited')
          AND json_extract(record_json, '$.match.series.status') = 'between_games'
          AND json_extract(record_json, '$.match.series.postponedUntil') IS NULL
          AND json_extract(record_json, '$.match.series.nextMatchId') IS NULL`,
    ).all() as { matchId: string; deadline: string | null }[];
  }

  async listLobbyDeadlines() {
    return this.db
      .prepare(
        `SELECT match_id AS matchId,
                COALESCE(json_extract(record_json, '$.match.series.offlineDeadline'),
                         json_extract(record_json, '$.match.seriesInactivityDeadline'),
                         json_extract(record_json, '$.match.seriesJoinDeadline'),
                         json_extract(record_json, '$.match.hostReturnDeadline')) AS deadline,
                status = 'pending' AND json_extract(record_json, '$.match.series.previousMatchId') IS NOT NULL AS seriesWait
           FROM matches
          WHERE mode = 'human_vs_human'
            AND status IN (SELECT value FROM json_each(?))
            AND (json_extract(record_json, '$.match.hostReturnDeadline') IS NOT NULL
              OR (status = 'pending' AND json_extract(record_json, '$.match.series.previousMatchId') IS NOT NULL))`,
      )
      .all(JSON.stringify(ACCOUNT_MATCH_STATUSES)) as { matchId: string; deadline: string | null; seriesWait: number }[];
  }

  async listOpenMatchCandidates(): Promise<StoredMatch[]> {
    const rows = this.db
      .prepare(
        `${SELECT_MATCH_STATE} WHERE m.mode = ? AND m.status = ? ORDER BY m.created_at ASC`,
      )
      .all("human_vs_human", "pending") as MatchStateRow[];
    return rows.map((row) => this.hydrateMatchRecord(row));
  }

  async listPublicMatchCandidates(): Promise<StoredMatch[]> {
    const rows = this.db
      .prepare(
        `${SELECT_MATCH_STATE}
         WHERE json_extract(m.record_json, '$.match.isPublic') = 1
           AND m.status IN ('pending', 'active', 'finished', 'forfeited')
         ORDER BY m.updated_at DESC`,
      )
      .all() as MatchStateRow[];
    return rows.map(matchCandidateFromRow);
  }

  async betaRunningMatchCounts(): Promise<{
    aiMatches: number;
    humanMatches: number;
  }> {
    return runSqliteStorageOperation(() => {
      const row = this.db
        .prepare(
          `
        SELECT count(*) FILTER (WHERE json_extract(record_json, '$.match.mode') <> 'human_vs_human') AS aiMatches,
               count(*) FILTER (WHERE json_extract(record_json, '$.match.mode') = 'human_vs_human') AS humanMatches
          FROM matches WHERE status = 'active' AND (coalesce(json_extract(record_json, '$.match.matchInterruption.hiddenPublished'),0) = 0 OR json_extract(record_json, '$.match.matchResumePending') IS NOT NULL)`,
        )
        .get() as { aiMatches: number; humanMatches: number };
      return row;
    });
  }

  async listActiveMatchSummariesByMatchIds(
    matchIds: readonly string[],
  ): Promise<Pick<StoredMatch, "match" | "sessions">[]> {
    if (!matchIds.length) return [];
    const rows = this.db
      .prepare(
        `SELECT json_extract(record_json, '$.match') AS matchJson,
                json_extract(record_json, '$.sessions') AS sessionsJson
           FROM matches
          WHERE status IN (SELECT value FROM json_each(?))
            AND match_id IN (SELECT value FROM json_each(?))`,
      )
      .all(JSON.stringify(ACCOUNT_MATCH_STATUSES), JSON.stringify(matchIds)) as {
      matchJson: string;
      sessionsJson: string;
    }[];
    return rows.map(({ matchJson, sessionsJson }) => ({
      match: JSON.parse(matchJson) as StoredMatch["match"],
      sessions: JSON.parse(sessionsJson) as StoredMatch["sessions"],
    }));
  }

  async listPublicMatchSummaries(): Promise<PublicMatchListCandidate[]> {
    const rows = this.db
      .prepare(
        `SELECT json_extract(m.record_json, '$.match') AS matchJson,
                json_type(m.record_json, '$.privateSealedSolo') = 'object' AS sealedDeckOrigin,
                json_extract(m.record_json, '$.startLobby.countdownSeconds') AS countdownSeconds,
                json_extract(m.record_json, '$.startLobby.preselectedDecks') AS preselectedDecks,
                json_extract(m.record_json, '$.sessions') AS sessionsJson,
                json_extract(m.record_json, '$.tokens') AS tokensJson,
                json_extract(m.record_json, '$.resultSnapshot') AS resultJson,
                m.state_version AS stateVersion,
                gs.game_state_json IS NOT NULL AS hasGameState,
                json_extract(gs.game_state_json, '$.stateVersion') AS storedStateVersion,
                json_extract(gs.game_state_json, '$.winner') AS winner
           FROM matches m
           LEFT JOIN game_states gs ON gs.match_id = m.match_id
          WHERE json_extract(m.record_json, '$.match.isPublic') = 1
            AND m.status IN ('pending', 'active', 'finished', 'forfeited')
          ORDER BY m.updated_at DESC`,
      )
      .all() as Array<{
        matchJson: string;
        sealedDeckOrigin: number | null;
        countdownSeconds: 3 | 5 | 10 | null;
        preselectedDecks: number | null;
        sessionsJson: string;
        tokensJson: string;
        resultJson: string | null;
        stateVersion: number | null;
        hasGameState: number;
        storedStateVersion: number | null;
        winner: string | null;
      }>;
    return rows.map((row) => {
      if (
        row.stateVersion !== row.storedStateVersion ||
        Boolean(row.hasGameState) !== (row.storedStateVersion !== null)
      )
        throw invalidStoredGameState(
          "Die Zustandsversionen von Match und Spielzustand widersprechen sich in SQLite.",
        );
      if (
        row.winner !== null &&
        row.winner !== "runner" &&
        row.winner !== "corp" &&
        row.winner !== "draw"
      )
        throw invalidStoredGameState(
          "Die gespeicherte Gewinnerseite ist ungültig.",
        );
      const match = JSON.parse(row.matchJson) as StoredMatch["match"];
      if (!row.hasGameState && match.status !== "pending")
        throw invalidStoredGameState("Der aktuelle Spielzustand fehlt in SQLite.");
      validateStoredMatchCardPool(match.matchId, match.settings?.cardPool);
      return {
        match,
        ...(row.sealedDeckOrigin ? { privateSealedOrigin: true as const } : {}),
        ...(row.countdownSeconds !== null ? { countdownSeconds: row.countdownSeconds } : {}),
        preselectedDecks: Boolean(row.preselectedDecks),
        sessions: JSON.parse(row.sessionsJson) as StoredMatch["sessions"],
        tokens: JSON.parse(row.tokensJson) as StoredMatch["tokens"],
        hasGameState: Boolean(row.hasGameState),
        ...(row.winner ? { winner: row.winner } : {}),
        ...(row.resultJson === null
          ? {}
          : { resultSnapshot: JSON.parse(row.resultJson) as NonNullable<StoredMatch["resultSnapshot"]> }),
      };
    });
  }

  async listResultSnapshotCandidates(): Promise<StoredMatch[]> {
    const rows = this.db
      .prepare(
        `${SELECT_MATCH_STATE}
         WHERE m.status IN ('finished', 'forfeited') ORDER BY m.updated_at DESC`,
      )
      .all() as MatchStateRow[];
    return rows.map(matchCandidateFromRow);
  }

  async listResultSnapshotCandidatesByMatchIds(
    matchIds: readonly string[],
  ): Promise<ResultSnapshotCandidate[]> {
    if (matchIds.length === 0) return [];
    const placeholders = matchIds.map(() => "?").join(", ");
    const rows = this.db
      .prepare(
        `SELECT m.record_json AS recordJson FROM matches m
         WHERE m.match_id IN (${placeholders})
           AND m.status IN ('finished', 'forfeited', 'cancelled', 'abandoned')
         ORDER BY m.updated_at DESC`,
      )
      .all(...matchIds) as { recordJson: string }[];
    // Completed matches already carry the saved result in their metadata.
    // The service loads a full record only to create a missing snapshot.
    return rows.map(({ recordJson }) => JSON.parse(recordJson) as StoredMatchMetadata);
  }

  async health(): Promise<StorageHealth> {
    const schemaVersion = Number(
      this.meta("schema_version") ?? SQLITE_STORAGE_SCHEMA_VERSION,
    );
    return {
      ok: true,
      kind: "sqlite",
      schemaVersion,
      storageFormat: this.meta("storage_format") ?? SQLITE_STORAGE_FORMAT,
      matchCount: this.matchCount(),
      database: basename(this.dbPath),
      ...(this.meta("last_migration_at")
        ? { lastMigrationAt: this.meta("last_migration_at")! }
        : {}),
    };
  }

  async backup(
    reason: BackupManifest["reason"] = "manual",
  ): Promise<{ backupDir: string; manifest: BackupManifest }> {
    return createSqliteStorageBackup({
      dbPath: this.dbPath,
      database: this.db,
      backupDir: this.backupDir,
      schemaVersion: Number(
        this.meta("schema_version") ?? SQLITE_STORAGE_SCHEMA_VERSION,
      ),
      matchCount: this.matchCount(),
      reason,
      source:
        reason === "pre_restore"
          ? "pre_restore_sqlite"
          : this.dbPath.endsWith(DEFAULT_SQLITE_STORAGE_PATH)
            ? "default_sqlite"
            : "configured_sqlite",
    });
  }

  async maintenanceSummary(
    now = new Date(),
  ): Promise<StorageMaintenanceSummary> {
    const matches = this.maintenanceMatchesInternal({}, now);
    const matchCountsByStatus: Partial<Record<MatchStatus, number>> = {};
    const matchCountsByMode: Partial<Record<MatchMode, number>> = {};
    for (const match of matches) {
      matchCountsByStatus[match.status] =
        (matchCountsByStatus[match.status] ?? 0) + 1;
      matchCountsByMode[match.mode] = (matchCountsByMode[match.mode] ?? 0) + 1;
    }
    const terminalCount = matches.filter((match) => match.terminal).length;
    const oldestMatchCreatedAt = matches
      .map((match) => match.createdAt)
      .sort()[0];
    const newestMatchUpdatedAt = matches
      .map((match) => match.updatedAt)
      .sort()
      .at(-1);
    return {
      backendOpsVersion: "Backend 0.5",
      generatedAt: now.toISOString(),
      database: {
        fileName: basename(this.dbPath),
        fileSizeBytes: existsSync(this.dbPath) ? statSync(this.dbPath).size : 0,
        pageSize: this.pragmaNumber("page_size"),
        pageCount: this.pragmaNumber("page_count"),
        freelistCount: this.pragmaNumber("freelist_count"),
      },
      schemaVersion: Number(
        this.meta("schema_version") ?? SQLITE_STORAGE_SCHEMA_VERSION,
      ),
      storageFormat: this.meta("storage_format") ?? SQLITE_STORAGE_FORMAT,
      matchCount: matches.length,
      terminalCount,
      nonTerminalCount: matches.length - terminalCount,
      activeForUpdateCount: (this.db.prepare(`SELECT count(*) AS count FROM matches WHERE status NOT IN ('finished','forfeited','cancelled','abandoned') AND NOT (status='active' AND coalesce(json_extract(record_json,'$.match.matchInterruption.storage'),'')='saved' AND coalesce(json_extract(record_json,'$.match.matchInterruption.hiddenPublished'),0)=1 AND json_extract(record_json,'$.match.matchResumePending') IS NULL)`).get() as {count:number}).count,
      matchCountsByStatus,
      matchCountsByMode,
      ...(oldestMatchCreatedAt ? { oldestMatchCreatedAt } : {}),
      ...(newestMatchUpdatedAt ? { newestMatchUpdatedAt } : {}),
      tableSizes: this.maintenanceTableSizes(matches),
      largestMatches: [...matches]
        .sort(
          (a, b) =>
            b.sizes.approximateTotalBytes - a.sizes.approximateTotalBytes,
        )
        .slice(0, 8),
    };
  }

  async maintenanceMatches(
    filters: StorageMaintenanceMatchFilters = {},
    now = new Date(),
  ): Promise<StorageMaintenanceMatchEntry[]> {
    return this.maintenanceMatchesInternal(filters, now);
  }

  async maintenanceMatchDetail(
    matchId: string,
    now = new Date(),
  ): Promise<StorageMaintenanceMatchDetail | undefined> {
    const entry = this.maintenanceMatchesInternal({}, now).find(
      (match) => match.matchId === matchId,
    );
    if (!entry) return undefined;
    const rows = this.db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM events WHERE match_id = ?) AS events,
          (SELECT COUNT(*) FROM state_snapshots WHERE match_id = ?) AS stateSnapshots,
          (SELECT COUNT(*) FROM action_receipts WHERE match_id = ?) AS actionReceipts,
          (SELECT COUNT(*) FROM undo_snapshots WHERE match_id = ?) AS undoSnapshots,
          (SELECT COUNT(*) FROM pending_undo WHERE match_id = ?) AS pendingUndo,
          (SELECT COUNT(*) FROM start_lobbies WHERE match_id = ?) AS startLobbies,
          (SELECT COUNT(*) FROM private_deck_snapshots WHERE match_id = ?) AS deckSnapshotsRedacted,
          (SELECT COUNT(*) FROM ai_decision_traces WHERE match_id = ?) AS aiDecisionTraces`,
      )
      .get(
        matchId,
        matchId,
        matchId,
        matchId,
        matchId,
        matchId,
        matchId,
        matchId,
      ) as {
      events: number;
      stateSnapshots: number;
      actionReceipts: number;
      undoSnapshots: number;
      pendingUndo: number;
      startLobbies: number;
      deckSnapshotsRedacted: number;
      aiDecisionTraces: number;
    };
    return {
      ...entry,
      tableRows: {
        events: Number(rows.events),
        stateSnapshots: Number(rows.stateSnapshots),
        actionReceipts: Number(rows.actionReceipts),
        undoSnapshots: Number(rows.undoSnapshots),
        pendingUndo: Number(rows.pendingUndo),
        startLobbies: Number(rows.startLobbies),
        deckSnapshotsRedacted: Number(rows.deckSnapshotsRedacted),
        aiDecisionTraces: Number(rows.aiDecisionTraces),
      },
      cleanupAssessment: {
        eligibleInReadOnlySlice: false,
        recommendation: "not_active",
        reason:
          "Backend 0.5 erster Schnitt ist read-only; echte Löschung bleibt bis Backup-, Dry-Run- und Restore-Tests gesperrt.",
      },
    };
  }

  async maintenanceAiDecisionTraceMatches(): Promise<
    StorageMaintenanceAiDecisionTraceMatchEntry[]
  > {
    const rows = this.db
      .prepare(
        `SELECT
          m.match_id AS matchId,
          m.status AS status,
          m.mode AS mode,
          m.created_at AS createdAt,
          m.updated_at AS updatedAt,
          m.record_json AS recordJson,
          COUNT(t.decision_index) AS traceCount,
          MIN(t.created_at) AS firstTraceAt,
          MAX(t.created_at) AS lastTraceAt
         FROM matches m
         LEFT JOIN ai_decision_traces t ON t.match_id = m.match_id
         GROUP BY m.match_id
         ORDER BY COALESCE(lastTraceAt, m.updated_at) DESC, m.updated_at DESC`,
      )
      .all() as Array<{
      matchId: string;
      status: MatchStatus;
      mode: MatchMode;
      createdAt: string;
      updatedAt: string;
      recordJson: string;
      traceCount: number;
      firstTraceAt?: string;
      lastTraceAt?: string;
    }>;
    return rows.flatMap((row) => {
      const record = JSON.parse(row.recordJson) as StoredMatch;
      const aiTraceMode =
        record.match.aiTraceMode === "summary"
          ? "summary"
          : record.match.aiTraceMode === "detailed"
            ? "detailed"
            : undefined;
      if (!aiTraceMode && Number(row.traceCount) === 0) return [];
      return [
        {
          matchId: row.matchId,
          status: row.status,
          mode: row.mode,
          aiTraceMode: aiTraceMode ?? "detailed",
          traceCount: Number(row.traceCount),
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          ...(row.firstTraceAt ? { firstTraceAt: row.firstTraceAt } : {}),
          ...(row.lastTraceAt ? { lastTraceAt: row.lastTraceAt } : {}),
        },
      ];
    });
  }

  async maintenanceAiDecisionTraceIndex(
    matchId: string,
    filters: { afterDecisionIndex?: number } = {},
  ): Promise<StorageMaintenanceAiDecisionTraceIndexEntry[]> {
    if (!this.tableExists("ai_decision_traces")) return [];
    return this.aiDecisionTraceRecords(matchId, filters).map((trace) =>
      aiDecisionTraceIndexEntry(trace),
    );
  }

  async maintenanceAiDecisionTraceDetail(
    matchId: string,
    decisionIndex: number,
  ): Promise<StorageMaintenanceAiDecisionTraceDetail | undefined> {
    if (!this.tableExists("ai_decision_traces")) return undefined;
    const row = this.aiDecisionTraceRow(matchId, decisionIndex);
    if (!row) return undefined;
    const trace = aiDecisionTraceRecordFromRow(matchId, row);
    return { ...aiDecisionTraceIndexEntry(trace), detail: trace.traceJson };
  }

  async maintenanceMatchAnalysis(
    matchId: string,
    filters: StorageMaintenanceMatchAnalysisFilters = {},
  ): Promise<StorageMaintenanceMatchAnalysisBundle | undefined> {
    const normalized = normalizeMatchAnalysisFilters(filters);
    const materialized = runSqliteReadSnapshot(this.db, () => {
      const match = this.db
        .prepare(
          `SELECT m.match_id AS matchId, m.status, m.mode,
             m.match_version AS matchVersion, m.state_version AS stateVersion,
             m.state_hash AS stateHash, m.created_at AS createdAt,
             m.updated_at AS updatedAt, m.record_json AS recordJson,
             p.private_deck_snapshots_json AS privateDeckSnapshotsJson
           FROM matches m
           LEFT JOIN private_deck_snapshots p ON p.match_id = m.match_id
           WHERE m.match_id = ?`,
        )
        .get(matchId) as
        | {
            matchId: string;
            status: MatchStatus;
            mode: MatchMode;
            matchVersion: number;
            stateVersion?: number;
            stateHash?: string;
            createdAt: string;
            updatedAt: string;
            recordJson: string;
            privateDeckSnapshotsJson?: string | null;
          }
        | undefined;
      if (!match) return undefined;

      const decisionRows = this.db
        .prepare(
          `SELECT event_id AS eventId,
             state_version AS stateVersion, match_version AS matchVersion,
             side, turn, decision_index AS decisionIndex,
             selected_action_id AS selectedActionId,
             selected_action_type AS selectedActionType, plan_kind AS planKind,
             score, confidence, created_at AS createdAt,
             schema_version AS schemaVersion, trace_json AS traceJson
           FROM ai_decision_traces
           WHERE match_id = ?
             AND (? IS NULL OR side = ?)
             AND (? IS NULL OR turn = ?)
             AND (? IS NULL OR decision_index >= ?)
             AND (? IS NULL OR decision_index <= ?)
           ORDER BY decision_index ASC LIMIT ?`,
        )
        .all(
          matchId,
          normalized.side ?? null,
          normalized.side ?? null,
          normalized.turn ?? null,
          normalized.turn ?? null,
          normalized.fromDecision ?? null,
          normalized.fromDecision ?? null,
          normalized.toDecision ?? null,
          normalized.toDecision ?? null,
          MATCH_ANALYSIS_DECISION_LIMIT + 1,
        ) as AiDecisionTraceRow[];
      const stateVersions = decisionRows.map((row) => Number(row.stateVersion));
      const firstStateVersion =
        stateVersions.length > 0 ? Math.min(...stateVersions) : undefined;
      const lastStateVersion =
        stateVersions.length > 0 ? Math.max(...stateVersions) : undefined;
      const hasNarrowDecisionScope =
        normalized.turn !== undefined ||
        normalized.fromDecision !== undefined ||
        normalized.toDecision !== undefined;
      const eventUpperStateVersion =
        !hasNarrowDecisionScope &&
        analysisMatchStatusIsTerminal(match.status) &&
        match.stateVersion !== undefined
          ? Number(match.stateVersion)
          : lastStateVersion;
      const eventRows = normalized.includeEvents
        ? (this.db
            .prepare(
              `SELECT event_id AS eventId, event_index AS eventIndex, state_version_before AS stateVersionBefore,
               state_version_after AS stateVersionAfter, state_hash_after AS stateHashAfter,
               public_payload_json AS publicPayloadJson, hidden_info_barrier AS hiddenInfoBarrier
             FROM events WHERE match_id = ?
               AND (? IS NULL OR event_index > ?)
               AND (? IS NULL OR state_version_after >= ? - 2)
               AND (? IS NULL OR state_version_before <= ? + 2)
             ORDER BY event_index ASC LIMIT ?`,
            )
            .all(
              matchId,
              normalized.afterEventIndex ?? null,
              normalized.afterEventIndex ?? null,
              firstStateVersion ?? null,
              firstStateVersion ?? null,
              eventUpperStateVersion ?? null,
              eventUpperStateVersion ?? null,
              normalized.eventLimit + 1,
            ) as Array<{
            eventId: MatchEventId;
            eventIndex: number;
            stateVersionBefore: number;
            stateVersionAfter: number;
            stateHashAfter: string;
            publicPayloadJson: string;
            hiddenInfoBarrier: number;
          }>)
        : undefined;
      return { match, eventRows, decisionRows };
    });
    if (!materialized) return undefined;

    const warnings: string[] = [];
    const unavailableSections: string[] = [];
    const hasMoreEvents =
      (materialized.eventRows?.length ?? 0) > normalized.eventLimit;
    const events = materialized.eventRows
      ?.slice(0, normalized.eventLimit)
      .map((row) => ({
        eventId: row.eventId,
        eventIndex: Number(row.eventIndex),
        stateVersionBefore: Number(row.stateVersionBefore),
        stateVersionAfter: Number(row.stateVersionAfter),
        stateHashAfter: row.stateHashAfter,
        publicPayload: decodeStoredPublicEvent(row),
        hiddenInfoBarrier: row.hiddenInfoBarrier === 1,
      }));
    if (hasMoreEvents)
      warnings.push(
        `Events wurden auf ${normalized.eventLimit} Einträge begrenzt; die nächste Seite kann mit afterEventIndex geladen werden.`,
      );

    const decisionRecords = materialized.decisionRows
      .slice(0, MATCH_ANALYSIS_DECISION_LIMIT)
      .map((row) => aiDecisionTraceRecordFromRow(matchId, row));
    if (materialized.decisionRows.length > MATCH_ANALYSIS_DECISION_LIMIT)
      warnings.push(
        `KI-Entscheidungen wurden auf ${MATCH_ANALYSIS_DECISION_LIMIT} Einträge begrenzt.`,
      );
    if (decisionRecords.length === 0)
      warnings.push(
        "Für den gewählten Entscheidungsbereich sind keine KI-Traces gespeichert.",
      );

    const decisions = decisionRecords.map(aiDecisionTraceIndexEntry);
    const ownDeckSnapshot = normalized.includeOwnDeckSnapshot
      ? projectOwnDeckSnapshotFromStoredJson({
          recordJson: materialized.match.recordJson,
          ...(materialized.match.privateDeckSnapshotsJson === undefined
            ? {}
            : {
                privateDeckSnapshotsJson:
                  materialized.match.privateDeckSnapshotsJson,
              }),
          ...(normalized.side ? { side: normalized.side } : {}),
        })
      : undefined;
    if (ownDeckSnapshot?.provenance === "unavailable")
      unavailableSections.push("ownDeckSnapshot");
    const persistedRecord = JSON.parse(materialized.match.recordJson) as Pick<
      StoredMatch,
      "resultSnapshot"
    >;
    const terminalStateIncluded =
      analysisMatchStatusIsTerminal(materialized.match.status) &&
      materialized.match.stateVersion !== undefined &&
      materialized.match.stateHash !== undefined &&
      events?.some(
        (event) =>
          event.stateVersionAfter === Number(materialized.match.stateVersion) &&
          event.stateHashAfter === materialized.match.stateHash,
      ) === true;
    if (
      normalized.includeEvents &&
      analysisMatchStatusIsTerminal(materialized.match.status) &&
      !terminalStateIncluded
    ) {
      warnings.push(
        "Das zurückgegebene Eventfenster enthält den terminalen Matchzustand nicht.",
      );
    }
    return {
      schemaVersion: "netgrid-match-analysis-bundle-v2",
      schemaVersions: {
        decisionIndex: "netgrid-decision-audit-availability-v1",
        historicalAudit: "ai-decision-historical-audit-v1",
        beliefCapture: "netgrid-ai-belief-capture-v1",
        ownDeckSnapshot: "netgrid-maintenance-own-deck-snapshot-v1",
        checkpointCapture: "netgrid-ai-decision-checkpoint-capture-v2",
      },
      match: {
        matchId: materialized.match.matchId,
        status: materialized.match.status,
        mode: materialized.match.mode,
        matchVersion: Number(materialized.match.matchVersion),
        ...(materialized.match.stateVersion === undefined
          ? {}
          : { stateVersion: Number(materialized.match.stateVersion) }),
        ...(materialized.match.stateHash
          ? { stateHash: materialized.match.stateHash }
          : {}),
        createdAt: materialized.match.createdAt,
        updatedAt: materialized.match.updatedAt,
      },
      scope: analysisScope(normalized),
      ...(events ? { events } : {}),
      decisions,
      ...(normalized.includeDecisionTraces
        ? {
            traces: decisionRecords.map((trace) => ({
              ...aiDecisionTraceIndexEntry(trace),
              detail: matchAnalysisTraceDetail(
                trace.traceJson,
                normalized.includeBeliefState,
              ),
            })),
          }
        : {}),
      ...(normalized.includeBeliefState
        ? { beliefStates: compactBeliefTimeline(decisionRecords) }
        : {}),
      ...(ownDeckSnapshot ? { ownDeckSnapshot } : {}),
      eventCoverage: {
        returnedEventCount: events?.length ?? 0,
        eventLimit: normalized.eventLimit,
        hasMoreEvents,
        ...(hasMoreEvents && events?.at(-1)
          ? { nextAfterEventIndex: events.at(-1)!.eventIndex }
          : {}),
        ...(events?.[0]
          ? {
              firstEventIndex: events[0].eventIndex,
              firstStateVersion: events[0].stateVersionBefore,
            }
          : {}),
        ...(events?.at(-1)
          ? {
              lastEventIndex: events.at(-1)!.eventIndex,
              lastStateVersion: events.at(-1)!.stateVersionAfter,
            }
          : {}),
        terminalStateIncluded,
      },
      terminal: {
        isTerminal: analysisMatchStatusIsTerminal(materialized.match.status),
        status: materialized.match.status,
        ...(materialized.match.stateVersion === undefined
          ? {}
          : { finalStateVersion: Number(materialized.match.stateVersion) }),
        ...(materialized.match.stateHash
          ? { finalStateHash: materialized.match.stateHash }
          : {}),
        ...(persistedRecord.resultSnapshot
          ? { resultSnapshot: persistedRecord.resultSnapshot }
          : {}),
      },
      diagnostics: { warnings, unavailableSections },
    };
  }

  async maintenanceDecisionAnalysisSource(
    matchId: string,
    decisionIndex: number,
  ): Promise<StorageMaintenanceDecisionAnalysisSource | undefined> {
    const materialized = runSqliteReadSnapshot(this.db, () => {
      const traceRow = this.aiDecisionTraceRow(matchId, decisionIndex);
      if (!traceRow) return undefined;
      const ownDeckRow = this.db
        .prepare(
          `SELECT m.record_json AS recordJson,
             p.private_deck_snapshots_json AS privateDeckSnapshotsJson
           FROM matches m
           LEFT JOIN private_deck_snapshots p ON p.match_id = m.match_id
           WHERE m.match_id = ?`,
        )
        .get(matchId) as
        | {
            recordJson: string;
            privateDeckSnapshotsJson?: string | null;
          }
        | undefined;
      if (!ownDeckRow) return undefined;
      const capturedSnapshot = (
        JSON.parse(traceRow.traceJson) as {
          historicalAudit?: {
            analysisSnapshot?: {
              snapshotId?: unknown;
              stateVersion?: unknown;
              matchVersion?: unknown;
              stateHash?: unknown;
            };
          };
        }
      ).historicalAudit?.analysisSnapshot;
      const snapshotId = capturedSnapshot?.snapshotId;
      const hasSnapshotReference = isStateSnapshotId(snapshotId);
      const snapshots = hasSnapshotReference
        ? (this.db
            .prepare(
              `SELECT snapshot_id AS snapshotId, state_version AS stateVersion,
             match_version AS matchVersion, state_hash AS stateHash,
             game_state_json AS gameStateJson
           FROM state_snapshots WHERE match_id = ? AND snapshot_id = ?`,
            )
            .all(matchId, snapshotId) as Array<{
            snapshotId: StateSnapshotId;
            stateVersion: number;
            matchVersion: number;
            stateHash: string;
            gameStateJson: string;
          }>)
        : [];
      const snapshotIssue: StorageMaintenanceDecisionAnalysisSource["snapshotIssue"] =
        !hasSnapshotReference
          ? "snapshot_reference_missing"
          : snapshots.length === 0
            ? "snapshot_missing"
            : snapshots.length > 1
              ? "snapshot_ambiguous"
              : snapshots[0]!.stateVersion !== traceRow.stateVersion ||
                  snapshots[0]!.stateVersion !==
                    capturedSnapshot?.stateVersion ||
                  snapshots[0]!.matchVersion !==
                    capturedSnapshot?.matchVersion ||
                  snapshots[0]!.stateHash !== capturedSnapshot?.stateHash
                ? "snapshot_binding_mismatch"
                : undefined;
      const events = this.db
        .prepare(
          `SELECT event_id AS eventId, event_index AS eventIndex,
             state_version_before AS stateVersionBefore, state_version_after AS stateVersionAfter,
             state_hash_after AS stateHashAfter, public_payload_json AS publicPayloadJson,
             hidden_info_barrier AS hiddenInfoBarrier
           FROM events WHERE match_id = ? AND event_index BETWEEN
             MAX(0, COALESCE((SELECT event_index FROM events WHERE match_id = ? AND event_id = ?), 0) - 4)
             AND COALESCE((SELECT event_index FROM events WHERE match_id = ? AND event_id = ?), 0) + 4
           ORDER BY event_index ASC`,
        )
        .all(
          matchId,
          matchId,
          traceRow.eventId,
          matchId,
          traceRow.eventId,
        ) as Array<{
        eventId: MatchEventId;
        eventIndex: number;
        stateVersionBefore: number;
        stateVersionAfter: number;
        stateHashAfter: string;
        publicPayloadJson: string;
        hiddenInfoBarrier: number;
      }>;
      const engineEventRows =
        snapshots.length === 1
          ? (this.db
              .prepare(
                `SELECT ee.event_id AS eventId, ee.event_index AS eventIndex, ee.event_json AS eventJson
                 FROM engine_events ee
                 INNER JOIN events e
                   ON e.match_id = ee.match_id AND e.event_id = ee.event_id
                 WHERE ee.match_id = ? AND e.state_version_after <= ?
                 ORDER BY ee.event_index ASC`,
              )
              .all(matchId, Number(traceRow.stateVersion)) as Array<{
              eventIndex: number;
              eventId: MatchEventId;
              eventJson: string;
            }>)
          : [];
      const eventPrefixCount =
        snapshots.length === 1
          ? Number(
              (
                this.db
                  .prepare(
                    `SELECT COUNT(*) AS count
                     FROM events
                     WHERE match_id = ? AND state_version_after <= ?`,
                  )
                  .get(matchId, Number(traceRow.stateVersion)) as {
                  count: number;
                }
              ).count,
            )
          : 0;
      return {
        traceRow,
        snapshots,
        events,
        engineEventRows,
        eventPrefixCount,
        ownDeckRow,
        snapshotIssue,
      };
    });
    if (!materialized) return undefined;
    const trace = aiDecisionTraceRecordFromRow(matchId, materialized.traceRow);
    const exactState =
      materialized.snapshotIssue === undefined &&
      materialized.snapshots.length === 1
        ? decodeStoredGameState(materialized.snapshots[0]!.gameStateJson)
        : undefined;
    const eventPrefixIsComplete =
      materialized.engineEventRows.length === materialized.eventPrefixCount &&
      materialized.engineEventRows.every(
        (row, index) => Number(row.eventIndex) === index,
      );
    const checkpointState =
      exactState && eventPrefixIsComplete
        ? hydrateSnapshotGameState(
            exactState,
            materialized.engineEventRows.map(decodeStoredEngineEvent),
          )
        : undefined;
    const checkpointReplayContext = checkpointState
      ? checkpointReplayContextFromStoredJson({
          matchId,
          recordJson: materialized.ownDeckRow.recordJson,
          ...(materialized.ownDeckRow.privateDeckSnapshotsJson === undefined
            ? {}
            : {
                privateDeckSnapshotsJson:
                  materialized.ownDeckRow.privateDeckSnapshotsJson,
              }),
          side: trace.side,
          state: checkpointState,
        })
      : undefined;
    return {
      trace: { ...aiDecisionTraceIndexEntry(trace), detail: trace.traceJson },
      ...(materialized.snapshotIssue === undefined &&
      materialized.snapshots.length === 1
        ? { snapshot: materialized.snapshots[0]! }
        : {}),
      surroundingEvents: materialized.events.map((row) => ({
        eventId: row.eventId,
        eventIndex: Number(row.eventIndex),
        stateVersionBefore: Number(row.stateVersionBefore),
        stateVersionAfter: Number(row.stateVersionAfter),
        stateHashAfter: row.stateHashAfter,
        publicPayload: decodeStoredPublicEvent(row),
        hiddenInfoBarrier: row.hiddenInfoBarrier === 1,
      })),
      ownDeckSnapshot: projectOwnDeckSnapshotFromStoredJson({
        recordJson: materialized.ownDeckRow.recordJson,
        ...(materialized.ownDeckRow.privateDeckSnapshotsJson === undefined
          ? {}
          : {
              privateDeckSnapshotsJson:
                materialized.ownDeckRow.privateDeckSnapshotsJson,
            }),
        side: trace.side,
        ...(exactState ? { state: exactState } : {}),
        includeZoneBalance: true,
      }),
      ...(checkpointReplayContext ? { checkpointReplayContext } : {}),
      ...(materialized.snapshotIssue
        ? { snapshotIssue: materialized.snapshotIssue }
        : {}),
    };
  }

  async maintenanceCleanupPreview(
    filters: StorageMaintenanceCleanupFilters,
    now = new Date(),
  ): Promise<StorageMaintenanceCleanupPreview> {
    return this.maintenanceCleanupPreviewInternal(filters, now);
  }

  async maintenanceCleanupApply(
    input: StorageMaintenanceCleanupApplyInput,
    now = new Date(),
  ): Promise<StorageMaintenanceCleanupApplyResult> {
    const preview = this.maintenanceCleanupPreviewInternal(input.filters, now);
    if (preview.previewId !== input.previewId)
      throw new Error("maintenance_preview_mismatch");
    if (preview.matchCount === 0) throw new Error("maintenance_no_matches");

    const beforeBytes = this.databaseSizeBytes();
    const backup =
      input.createBackup === true
        ? await this.backup("pre_cleanup")
        : undefined;
    const deletedMatchIds = preview.matches.map((match) => match.matchId);
    const deletedCount = this.deleteWholeMatches(deletedMatchIds);
    const afterDeleteBytes = this.databaseSizeBytes();
    const integrityCheck = this.integrityCheck();
    if (integrityCheck !== "ok")
      throw new StorageError(
        "storage_corrupt",
        "Storage-Integritätsprüfung ist fehlgeschlagen.",
      );

    let afterVacuumBytes: number | undefined;
    if (input.vacuumAfter && deletedCount > 0) {
      this.db.exec("VACUUM");
      afterVacuumBytes = this.databaseSizeBytes();
    }

    return {
      backendOpsVersion: "Backend 0.5",
      generatedAt: now.toISOString(),
      previewId: preview.previewId,
      filters: preview.filters,
      deletedCount,
      deletedMatchIds,
      approximateBytes: preview.approximateBytes,
      backupCreated: Boolean(backup),
      ...(backup
        ? {
            backup: {
              backupDir: backup.backupDir,
              backupId: backup.manifest.backupId,
              createdAt: backup.manifest.createdAt,
            },
          }
        : {}),
      integrityCheck,
      vacuum: {
        requested: input.vacuumAfter === true,
        performed: input.vacuumAfter === true && deletedCount > 0,
      },
      database: {
        beforeBytes,
        afterDeleteBytes,
        ...(afterVacuumBytes !== undefined ? { afterVacuumBytes } : {}),
      },
    };
  }

  async maintenanceCompactSnapshots(
    now = new Date(),
  ): Promise<StorageMaintenanceSnapshotCompactionResult> {
    const generatedAt = now.toISOString();
    const beforeBytes = this.databaseSizeBytes();
    const beforePayloadBytes = this.compactionPayloadBytes();
    const backup = await this.backup("pre_compaction");
    const rows = this.db
      .prepare(
        "SELECT match_id AS matchId, record_json AS recordJson FROM matches ORDER BY created_at ASC",
      )
      .all() as Array<{ matchId: string; recordJson: string }>;
    const result = {
      compactedMatchIds: new Set<string>(),
      recordRowsCompacted: 0,
      gameStateRowsCompacted: 0,
      stateSnapshotRowsCompacted: 0,
    };

    this.transaction(() => {
      const updateMatch = this.db.prepare(
        "UPDATE matches SET record_json = ? WHERE match_id = ?",
      );
      const updateGameState = this.db.prepare(
        "UPDATE game_states SET game_state_json = ? WHERE match_id = ?",
      );
      const updateSnapshot = this.db.prepare(
        "UPDATE state_snapshots SET game_state_json = ? WHERE match_id = ? AND snapshot_id = ?",
      );
      for (const row of rows) {
        const record = JSON.parse(row.recordJson) as StoredMatch;
        const gameStateRow = this.db
          .prepare(
            "SELECT game_state_json AS gameStateJson FROM game_states WHERE match_id = ?",
          )
          .get(row.matchId) as { gameStateJson?: string | null } | undefined;
        const gameState = gameStateRow?.gameStateJson
          ? decodeStoredGameState(gameStateRow.gameStateJson)
          : undefined;
        const snapshotRows = this.db
          .prepare(
            "SELECT snapshot_id AS snapshotId, game_state_json AS gameStateJson FROM state_snapshots WHERE match_id = ? ORDER BY state_version ASC",
          )
          .all(row.matchId) as Array<{
          snapshotId: StateSnapshotId;
          gameStateJson: string;
        }>;
        const snapshots = snapshotRows.map((snapshot) => ({
          snapshotId: snapshot.snapshotId,
          gameState: decodeStoredGameState(snapshot.gameStateJson),
        }));

        const compactRecordJson = JSON.stringify(
          compactRecordForStorage(record),
        );
        if (compactRecordJson !== row.recordJson) {
          updateMatch.run(compactRecordJson, row.matchId);
          result.recordRowsCompacted += 1;
          result.compactedMatchIds.add(row.matchId);
        }

        if (gameState && gameStateRow?.gameStateJson) {
          const compactGameStateJson = JSON.stringify(
            gameStateForStorage(gameState),
          );
          if (compactGameStateJson !== gameStateRow.gameStateJson) {
            updateGameState.run(compactGameStateJson, row.matchId);
            result.gameStateRowsCompacted += 1;
            result.compactedMatchIds.add(row.matchId);
          }
        }

        for (const snapshot of snapshots) {
          const original = snapshotRows.find(
            (candidate) => candidate.snapshotId === snapshot.snapshotId,
          );
          const compactSnapshotJson = JSON.stringify(
            gameStateForStorage(snapshot.gameState),
          );
          if (original && compactSnapshotJson !== original.gameStateJson) {
            updateSnapshot.run(
              compactSnapshotJson,
              row.matchId,
              snapshot.snapshotId,
            );
            result.stateSnapshotRowsCompacted += 1;
            result.compactedMatchIds.add(row.matchId);
          }
        }
      }
    });

    const integrityCheck = this.integrityCheck();
    if (integrityCheck !== "ok")
      throw new StorageError(
        "storage_corrupt",
        "Storage-Integritätsprüfung ist fehlgeschlagen.",
      );
    return {
      backendOpsVersion: "Backend 0.5",
      generatedAt,
      backup: {
        backupDir: backup.backupDir,
        backupId: backup.manifest.backupId,
        createdAt: backup.manifest.createdAt,
      },
      backupCreated: true,
      matchesScanned: rows.length,
      compactedMatchCount: result.compactedMatchIds.size,
      recordRowsCompacted: result.recordRowsCompacted,
      gameStateRowsCompacted: result.gameStateRowsCompacted,
      stateSnapshotRowsCompacted: result.stateSnapshotRowsCompacted,
      integrityCheck,
      database: {
        beforeBytes,
        afterRewriteBytes: this.databaseSizeBytes(),
        beforePayloadBytes,
        afterPayloadBytes: this.compactionPayloadBytes(),
      },
    };
  }

  async maintenanceOptimize(
    now = new Date(),
  ): Promise<StorageMaintenanceOptimizeResult> {
    const generatedAt = now.toISOString();
    const beforeBytes = this.databaseSizeBytes();
    const pageSize = this.pragmaNumber("page_size");
    const freelistPagesBefore = this.pragmaNumber("freelist_count");
    const backup = await this.backup("pre_optimization");

    const normalizedAiDebugEventRows = this.transaction(() => {
      const result = this.db
        .prepare(
          `UPDATE events
           SET public_payload_json = json_remove(public_payload_json, '$.publicPayload.aiDecisionDebug')
           WHERE json_type(public_payload_json, '$.publicPayload.aiDecisionDebug') IS NOT NULL`,
        )
        .run();
      return Number(result.changes);
    });

    this.db.exec("VACUUM");
    this.db.exec("PRAGMA optimize");
    this.db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    const integrityCheck = this.integrityCheck();
    const afterBytes = this.databaseSizeBytes();

    return {
      backendOpsVersion: "Backend 0.5",
      generatedAt,
      backup: {
        backupDir: backup.backupDir,
        backupId: backup.manifest.backupId,
        createdAt: backup.manifest.createdAt,
      },
      backupCreated: true,
      normalizedAiDebugEventRows,
      integrityCheck,
      database: {
        beforeBytes,
        afterBytes,
        reclaimedBytes: Math.max(0, beforeBytes - afterBytes),
        pageSize,
        freelistPagesBefore,
        freelistPagesAfter: this.pragmaNumber("freelist_count"),
      },
    };
  }

  async maintenanceCleanupPolicy(): Promise<StorageMaintenanceCleanupPolicy> {
    return this.maintenanceCleanupPolicyInternal();
  }

  async setMaintenanceCleanupPolicy(
    input: StorageMaintenanceCleanupPolicyInput,
    now = new Date(),
  ): Promise<StorageMaintenanceCleanupPolicy> {
    const current = this.maintenanceCleanupPolicyInternal();
    const policy = normalizeCleanupPolicy(
      input,
      now.toISOString(),
      current.lastRun,
    );
    this.setMeta(
      "maintenance_cleanup_policy_json",
      JSON.stringify(policy),
      now.toISOString(),
    );
    return policy;
  }

  // Revisit deferred compaction on the next pass, even without new deletions.
  private compactIdleDatabase(): void {
    const free = this.pragmaNumber("freelist_count");
    const bytes = free * this.pragmaNumber("page_size");
    if (
      bytes < 1024 * 1024 ||
      (free * 10 < this.pragmaNumber("page_count") && bytes < 64 * 1024 * 1024)
    )
      return;
    if (
      this.db
        .prepare(
          "SELECT 1 FROM matches WHERE status NOT IN (?, ?, ?, ?) LIMIT 1",
        )
        .get(...AUTOMATIC_CLEANUP_STATUSES)
    )
      return;
    this.db.exec("VACUUM");
    this.integrityCheck();
  }

  async runMaintenanceCleanupPolicy(
    now = new Date(),
  ): Promise<StorageMaintenanceCleanupPolicyRunResult> {
    const policy = this.maintenanceCleanupPolicyInternal();
    const startedAt = now.toISOString();
    if (!policy.enabled) {
      const nextPolicy = this.recordCleanupPolicyRun(policy, {
        startedAt,
        finishedAt: startedAt,
        matchedCount: 0,
        deletedCount: 0,
        approximateBytes: 0,
        backupCreated: false,
        skippedReason: "disabled",
      });
      return {
        backendOpsVersion: "Backend 0.5",
        generatedAt: startedAt,
        policy: nextPolicy,
        skippedReason: "disabled",
      };
    }

    const filters: StorageMaintenanceCleanupFilters = {
      statuses: policy.statuses,
      olderThanMinutes: policy.olderThanDays * 24 * 60,
      ...(policy.limit !== undefined ? { limit: policy.limit } : {}),
      ...(policy.includeProtected !== undefined
        ? { includeProtected: policy.includeProtected }
        : {}),
    };
    const preview = this.maintenanceCleanupPreviewInternal(filters, now);
    if (preview.matchCount === 0) {
      if (policy.vacuumAfter) this.compactIdleDatabase();
      const finishedAt = new Date().toISOString();
      const nextPolicy = this.recordCleanupPolicyRun(policy, {
        startedAt,
        finishedAt,
        matchedCount: 0,
        deletedCount: 0,
        approximateBytes: 0,
        backupCreated: false,
        skippedReason: "no_matches",
      });
      return {
        backendOpsVersion: "Backend 0.5",
        generatedAt: finishedAt,
        policy: nextPolicy,
        preview,
        skippedReason: "no_matches",
      };
    }

    try {
      const applyResult = await this.maintenanceCleanupApply(
        {
          filters,
          previewId: preview.previewId,
          createBackup: policy.createBackup === true,
        },
        now,
      );
      let vacuumError = false;
      if (policy.vacuumAfter) {
        try {
          this.compactIdleDatabase();
        } catch {
          vacuumError = true;
        }
      }
      const finishedAt = new Date().toISOString();
      const nextPolicy = this.recordCleanupPolicyRun(policy, {
        startedAt,
        finishedAt,
        matchedCount: preview.matchCount,
        deletedCount: applyResult.deletedCount,
        ...(vacuumError ? { errorCode: "cleanup_compaction_failed" } : {}),
        approximateBytes: applyResult.approximateBytes,
        backupCreated: applyResult.backupCreated,
        ...(applyResult.backup
          ? { backupId: applyResult.backup.backupId }
          : {}),
      });
      return {
        backendOpsVersion: "Backend 0.5",
        generatedAt: finishedAt,
        policy: nextPolicy,
        preview,
        applyResult,
      };
    } catch (error) {
      const finishedAt = new Date().toISOString();
      const nextPolicy = this.recordCleanupPolicyRun(policy, {
        startedAt,
        finishedAt,
        matchedCount: preview.matchCount,
        deletedCount: 0,
        approximateBytes: preview.approximateBytes,
        backupCreated: false,
        errorCode: error instanceof Error ? error.message : "cleanup_failed",
      });
      return {
        backendOpsVersion: "Backend 0.5",
        generatedAt: finishedAt,
        policy: nextPolicy,
        preview,
      };
    }
  }

  async maintenanceSetRetentionProtection(
    matchId: string,
    protectedValue: boolean,
    now = new Date(),
  ): Promise<StorageMaintenanceMatchDetail | undefined> {
    const record = await this.load(matchId);
    if (!record) return undefined;
    const nowIso = now.toISOString();
    record.match.retentionProtection = protectedValue
      ? { protected: true, protectedAt: nowIso }
      : { protected: false };
    record.match.updatedAt = nowIso;
    record.match.matchVersion += 1;
    await this.save(record);
    return this.maintenanceMatchDetail(matchId, now);
  }

  close(): void {
    this.engineJournalCache.clear();
    this.db.close();
  }

  private ensureSchema(): void {
    const hasMeta = this.tableExists("storage_meta");
    if (!hasMeta) {
      if (this.userTableCount() > 0) {
        throw new StorageError(
          "schema_missing",
          "Storage-Schema konnte nicht sicher erkannt werden.",
        );
      }
      this.createSchema();
      return;
    }
    const version = Number(this.meta("schema_version") ?? 0);
    if (!Number.isInteger(version))
      throw new StorageError(
        "schema_missing",
        "Storage-Schema konnte nicht sicher erkannt werden.",
      );
    if (version > SQLITE_STORAGE_SCHEMA_VERSION)
      throw new StorageError(
        "schema_too_new",
        "Storage ist neuer als dieser Servercode.",
      );
    if (
      version < SQLITE_STORAGE_SCHEMA_VERSION ||
      this.meta("storage_format") !== SQLITE_STORAGE_FORMAT
    )
      throw new StorageError(
        "schema_missing",
        "Storage nutzt nicht das aktuelle Schema.",
      );
    this.createSchema();
  }

  private createSchema(): void {
    this.transaction(() => {
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS storage_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS accounts (
          account_id TEXT PRIMARY KEY,
          login_name TEXT NOT NULL,
          login_name_normalized TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          status TEXT NOT NULL,
          role TEXT NOT NULL,
          credential_version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );
        CREATE TABLE IF NOT EXISTS account_password_credentials (
          account_id TEXT PRIMARY KEY,
          algorithm TEXT NOT NULL,
          parameters_version INTEGER NOT NULL,
          salt TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          key_length INTEGER NOT NULL,
          cost INTEGER NOT NULL,
          block_size INTEGER NOT NULL,
          parallelization INTEGER NOT NULL,
          max_memory INTEGER NOT NULL,
          changed_at TEXT NOT NULL,
          must_change INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS account_credentials (
          credential_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          public_key TEXT NOT NULL,
          sign_count INTEGER NOT NULL,
          label TEXT,
          created_at TEXT NOT NULL,
          last_used_at TEXT,
          revoked_at TEXT,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS account_sessions (
          session_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          session_token_hash TEXT NOT NULL UNIQUE,
          csrf_token_hash TEXT NOT NULL,
          credential_version INTEGER NOT NULL,
          auth_strength TEXT NOT NULL DEFAULT 'password',
          created_at TEXT NOT NULL,
          last_seen_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          revoked_at TEXT,
          device_label TEXT,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_account_sessions_account_active
          ON account_sessions(account_id, revoked_at, expires_at);
        CREATE TABLE IF NOT EXISTS account_invites (
          invite_id TEXT PRIMARY KEY,
          invite_token_hash TEXT NOT NULL UNIQUE,
          target_account_id TEXT NOT NULL,
          created_by_account_id TEXT,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          revoked_at TEXT,
          FOREIGN KEY (target_account_id) REFERENCES accounts(account_id) ON DELETE CASCADE,
          FOREIGN KEY (created_by_account_id) REFERENCES accounts(account_id) ON DELETE SET NULL
        );
        CREATE TABLE IF NOT EXISTS account_reset_tokens (
          reset_id TEXT PRIMARY KEY,
          reset_token_hash TEXT NOT NULL UNIQUE,
          target_account_id TEXT NOT NULL,
          created_by_account_id TEXT,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          revoked_at TEXT,
          FOREIGN KEY (target_account_id) REFERENCES accounts(account_id) ON DELETE CASCADE,
          FOREIGN KEY (created_by_account_id) REFERENCES accounts(account_id) ON DELETE SET NULL
        );
        CREATE TABLE IF NOT EXISTS account_decks (
          cloud_deck_id TEXT PRIMARY KEY,
          owner_account_id TEXT NOT NULL,
          deck_version INTEGER NOT NULL,
          name TEXT NOT NULL,
          side TEXT NOT NULL,
          identity_card_id TEXT NOT NULL,
          card_pool_snapshot_id TEXT NOT NULL,
          card_pool_version TEXT,
          format_profile_id TEXT NOT NULL,
          format_profile_version TEXT,
          validation_status TEXT NOT NULL,
          deck_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          FOREIGN KEY (owner_account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_account_decks_owner_active
          ON account_decks(owner_account_id, deleted_at, updated_at);
        CREATE TABLE IF NOT EXISTS account_match_start_preferences (
          account_id TEXT PRIMARY KEY,
          preferences_json TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        ${ACCOUNT_UI_PREFERENCES_SCHEMA}
        ${ACCOUNT_REGISTRATION_INVITE_SCHEMA}
        CREATE TABLE IF NOT EXISTS matches (
          match_id TEXT PRIMARY KEY,
          status TEXT NOT NULL,
          mode TEXT NOT NULL,
          match_version INTEGER NOT NULL,
          seed TEXT,
          baseline_json TEXT NOT NULL,
          settings_json TEXT NOT NULL,
          lifecycle_json TEXT,
          record_json TEXT NOT NULL,
          state_version INTEGER,
          state_hash TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_sealed_series_one_successor
          ON matches(json_extract(record_json,'$.match.series.previousMatchId'))
          WHERE json_extract(record_json,'$.privateSealedSolo.sessionId') IS NOT NULL
            AND json_extract(record_json,'$.match.series.previousMatchId') IS NOT NULL;
        CREATE TABLE IF NOT EXISTS match_journal_counts (
          match_id TEXT PRIMARY KEY,
          public_event_count INTEGER NOT NULL DEFAULT 0 CHECK (public_event_count >= 0),
          engine_event_count INTEGER NOT NULL DEFAULT 0 CHECK (engine_event_count >= 0),
          engine_event_generation INTEGER NOT NULL DEFAULT 0 CHECK (engine_event_generation >= 0),
          action_receipt_count INTEGER NOT NULL DEFAULT 0 CHECK (action_receipt_count >= 0),
          ai_decision_trace_count INTEGER NOT NULL DEFAULT 0 CHECK (ai_decision_trace_count >= 0),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TRIGGER IF NOT EXISTS matches_journal_counts_insert AFTER INSERT ON matches
        BEGIN
          INSERT INTO match_journal_counts(match_id) VALUES (NEW.match_id);
        END;
        CREATE TABLE IF NOT EXISTS account_match_participants (
          match_id TEXT NOT NULL,
          participant_slot TEXT NOT NULL CHECK (participant_slot IN ('player_a', 'player_b')),
          account_id TEXT NOT NULL,
          bound_at TEXT NOT NULL,
          binding_source TEXT NOT NULL CHECK (binding_source IN ('authenticated_create', 'authenticated_join', 'inherited_recreate', 'inherited_series_next')),
          PRIMARY KEY (match_id, participant_slot),
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_account_match_participants_account_bound
          ON account_match_participants(account_id, bound_at);
        CREATE TABLE IF NOT EXISTS account_game_results (
          account_game_result_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          origin_match_id TEXT NOT NULL,
          participant_slot TEXT NOT NULL CHECK (participant_slot IN ('player_a', 'player_b')),
          series_id TEXT,
          game_number INTEGER,
          completed_at TEXT NOT NULL,
          side TEXT NOT NULL CHECK (side IN ('runner', 'corp')),
          outcome TEXT NOT NULL CHECK (outcome IN ('win', 'loss', 'draw', 'abandoned')),
          finish_kind TEXT NOT NULL CHECK (finish_kind IN ('regular', 'forfeit', 'time_expired', 'leave', 'abandon')),
          opponent_kind TEXT NOT NULL CHECK (opponent_kind IN ('account', 'guest', 'ai')),
          match_mode TEXT NOT NULL,
          match_format TEXT NOT NULL,
          card_pool TEXT NOT NULL,
          agenda_points_for INTEGER NOT NULL,
          agenda_points_against INTEGER NOT NULL,
          match_points INTEGER NOT NULL,
          statistics_eligible INTEGER NOT NULL CHECK (statistics_eligible IN (0, 1)),
          exclusion_reason TEXT CHECK (exclusion_reason IS NULL OR exclusion_reason IN ('self_play')),
          recorded_at TEXT NOT NULL,
          UNIQUE (account_id, origin_match_id, participant_slot),
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_account_game_results_account_completed
          ON account_game_results(account_id, completed_at DESC, account_game_result_id DESC);
        CREATE TABLE IF NOT EXISTS account_series_results (
          account_series_result_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          series_id TEXT NOT NULL,
          participant_slot TEXT NOT NULL CHECK (participant_slot IN ('player_a', 'player_b')),
          completed_at TEXT NOT NULL,
          outcome TEXT NOT NULL CHECK (outcome IN ('win', 'loss', 'draw')),
          opponent_kind TEXT NOT NULL CHECK (opponent_kind IN ('account', 'guest', 'ai')),
          games_played INTEGER NOT NULL,
          wins INTEGER NOT NULL,
          losses INTEGER NOT NULL,
          draws INTEGER NOT NULL,
          match_points_for INTEGER NOT NULL,
          match_points_against INTEGER NOT NULL,
          agenda_points_for INTEGER NOT NULL,
          agenda_points_against INTEGER NOT NULL,
          statistics_eligible INTEGER NOT NULL CHECK (statistics_eligible IN (0, 1)),
          exclusion_reason TEXT CHECK (exclusion_reason IS NULL OR exclusion_reason IN ('self_play')),
          recorded_at TEXT NOT NULL,
          UNIQUE (account_id, series_id, participant_slot),
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_account_series_results_account_completed
          ON account_series_results(account_id, completed_at DESC, account_series_result_id DESC);
        CREATE TABLE IF NOT EXISTS sessions (
          match_id TEXT NOT NULL,
          session_id TEXT NOT NULL,
          side TEXT NOT NULL,
          display_name TEXT NOT NULL,
          session_token_hash TEXT NOT NULL,
          reconnect_token_hash TEXT NOT NULL,
          connected INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          last_seen_at TEXT NOT NULL,
          PRIMARY KEY (match_id, session_id),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS tokens (
          match_id TEXT NOT NULL,
          token_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          allowed_side TEXT NOT NULL,
          token_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT,
          revoked_at TEXT,
          used_at TEXT,
          PRIMARY KEY (match_id, token_id),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS game_states (
          match_id TEXT PRIMARY KEY,
          state_version INTEGER,
          state_hash TEXT,
          game_state_json TEXT,
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS events (
          match_id TEXT NOT NULL,
          event_id INTEGER NOT NULL CHECK (typeof(event_id) = 'integer' AND event_id > 0),
          event_index INTEGER NOT NULL,
          state_version_before INTEGER NOT NULL,
          state_version_after INTEGER NOT NULL,
          state_hash_after TEXT NOT NULL,
          public_payload_json TEXT NOT NULL,
          history_json TEXT NOT NULL,
          private_payload_local_only INTEGER NOT NULL,
          hidden_info_barrier INTEGER NOT NULL,
          PRIMARY KEY (match_id, event_id),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_events_match_event_index
          ON events(match_id, event_index);
        CREATE TABLE IF NOT EXISTS engine_events (
          match_id TEXT NOT NULL,
          event_id INTEGER NOT NULL CHECK (typeof(event_id) = 'integer' AND event_id > 0),
          event_index INTEGER NOT NULL,
          event_json TEXT NOT NULL,
          PRIMARY KEY (match_id, event_id),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_engine_events_match_event_index
          ON engine_events(match_id, event_index);
        CREATE TRIGGER IF NOT EXISTS engine_events_append_at_tail BEFORE INSERT ON engine_events
        WHEN NEW.event_index IS NOT (
          SELECT engine_event_count FROM match_journal_counts WHERE match_id = NEW.match_id
        )
        BEGIN
          SELECT RAISE(ABORT, 'engine events must append at the next index');
        END;
        CREATE TRIGGER IF NOT EXISTS engine_events_generation_update AFTER UPDATE ON engine_events
        BEGIN
          UPDATE match_journal_counts SET engine_event_generation = engine_event_generation + 1
          WHERE match_id = NEW.match_id;
          SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'journal counts missing') END;
        END;
        CREATE TABLE IF NOT EXISTS ai_decision_traces (
          match_id TEXT NOT NULL,
          event_id INTEGER NOT NULL CHECK (typeof(event_id) = 'integer' AND event_id > 0),
          state_version INTEGER NOT NULL,
          match_version INTEGER NOT NULL,
          side TEXT NOT NULL,
          turn INTEGER NOT NULL,
          decision_index INTEGER NOT NULL CHECK (decision_index > 0),
          selected_action_id TEXT,
          selected_action_type TEXT,
          plan_kind TEXT,
          score REAL,
          confidence REAL,
          created_at TEXT NOT NULL,
          schema_version TEXT NOT NULL,
          trace_json TEXT NOT NULL,
          PRIMARY KEY (match_id, decision_index),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE,
          FOREIGN KEY (match_id, event_id) REFERENCES events(match_id, event_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS action_receipts (
          match_id TEXT NOT NULL,
          idempotency_key TEXT NOT NULL,
          side TEXT NOT NULL,
          accepted INTEGER NOT NULL,
          state_version_before INTEGER NOT NULL,
          state_version_after INTEGER NOT NULL,
          state_hash_after TEXT NOT NULL,
          error_code TEXT,
          PRIMARY KEY (match_id, idempotency_key, side),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_ai_decision_traces_event
          ON ai_decision_traces(match_id, event_id, decision_index DESC);
        CREATE TABLE IF NOT EXISTS state_snapshots (
          match_id TEXT NOT NULL,
          snapshot_id INTEGER NOT NULL CHECK (
            typeof(snapshot_id) = 'integer' AND snapshot_id BETWEEN 1 AND 9007199254740991
          ),
          state_version INTEGER NOT NULL,
          match_version INTEGER NOT NULL,
          state_hash TEXT NOT NULL,
          game_state_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          hidden_info_barrier INTEGER NOT NULL,
          PRIMARY KEY (match_id, snapshot_id),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_state_snapshots_match_state
          ON state_snapshots(match_id, state_version, snapshot_id);
        CREATE TABLE IF NOT EXISTS undo_snapshots (
          match_id TEXT NOT NULL,
          undo_request_id TEXT NOT NULL,
          target_event_id INTEGER NOT NULL CHECK (typeof(target_event_id) = 'integer' AND target_event_id > 0),
          snapshot_id INTEGER,
          requested_by TEXT NOT NULL,
          status TEXT NOT NULL,
          hidden_info_safe INTEGER NOT NULL,
          CHECK (
            (status = 'blocked' AND snapshot_id IS NULL) OR
            (status <> 'blocked' AND typeof(snapshot_id) = 'integer' AND snapshot_id BETWEEN 1 AND 9007199254740991)
          ),
          PRIMARY KEY (match_id, undo_request_id),
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS pending_undo (
          match_id TEXT PRIMARY KEY,
          pending_undo_json TEXT NOT NULL,
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS private_deck_snapshots (
          match_id TEXT PRIMARY KEY,
          private_deck_snapshots_json TEXT NOT NULL,
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS start_lobbies (
          match_id TEXT PRIMARY KEY,
          start_lobby_json TEXT NOT NULL,
          FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
        );
      `);
      for (const [table, count] of JOURNAL_TABLES) {
        const generationOnDelete = table === "engine_events"
          ? ", engine_event_generation = engine_event_generation + 1"
          : "";
        this.db.exec(`
          CREATE TRIGGER IF NOT EXISTS ${table}_count_insert AFTER INSERT ON ${table}
          BEGIN
            UPDATE match_journal_counts SET ${count} = ${count} + 1 WHERE match_id = NEW.match_id;
            SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'journal counts missing') END;
          END;
          CREATE TRIGGER IF NOT EXISTS ${table}_count_delete AFTER DELETE ON ${table}
          BEGIN
            UPDATE match_journal_counts SET ${count} = ${count} - 1${generationOnDelete} WHERE match_id = OLD.match_id;
            SELECT CASE WHEN changes() <> 1 AND EXISTS(SELECT 1 FROM matches WHERE match_id = OLD.match_id)
              THEN RAISE(ABORT, 'journal counts missing') END;
          END;
          CREATE TRIGGER IF NOT EXISTS ${table}_match_immutable BEFORE UPDATE OF match_id ON ${table}
          WHEN OLD.match_id <> NEW.match_id
          BEGIN
            SELECT RAISE(ABORT, 'journal match_id cannot change');
          END;
        `);
      }
      const now = new Date().toISOString();
      this.setMeta(
        "schema_version",
        String(SQLITE_STORAGE_SCHEMA_VERSION),
        now,
      );
      this.setMeta("storage_format", SQLITE_STORAGE_FORMAT, now);
      if (!this.meta("created_at")) this.setMeta("created_at", now, now);
      if (!this.meta("last_migration_at"))
        this.setMeta("last_migration_at", now, now);
      if (!this.meta("account_statistics_since"))
        this.setMeta("account_statistics_since", now, now);
    });
  }

  private hydrateMatchRecord(
    row: MatchStateRow,
    options: RecordLoadOptions = {},
  ): StoredMatch {
    const record: StoredMatchWithStorageFlags = matchCandidateFromRow(row);
    this.hydrateRecordFromTables(row, record, options);
    if (record.gameState)
      checkSuspendedState(record.gameState, record.eventLog.at(-1));
    validateStoredMatch(record);
    return record;
  }

  private backfillExistingMatchesAsPublic(): void {
    if (this.meta(PUBLIC_MATCH_BACKFILL_META_KEY)) return;
    this.transaction(() => {
      const rows = this.db
        .prepare(
          "SELECT match_id AS matchId, record_json AS recordJson FROM matches",
        )
        .all() as Array<{ matchId: string; recordJson: string }>;
      const update = this.db.prepare(
        "UPDATE matches SET record_json = ? WHERE match_id = ?",
      );
      for (const row of rows) {
        const record = JSON.parse(row.recordJson) as {
          match?: { isPublic?: unknown; discoverableInLan?: unknown };
        };
        if (!record.match) continue;
        record.match.isPublic = true;
        delete record.match.discoverableInLan;
        update.run(JSON.stringify(record), row.matchId);
      }
      const now = new Date().toISOString();
      this.setMeta(PUBLIC_MATCH_BACKFILL_META_KEY, now, now);
      this.setMeta("last_migration_at", now, now);
    });
  }

  private hydrateRecordFromTables(
    row: MatchStateRow,
    record: StoredMatchWithStorageFlags,
    options: RecordLoadOptions = {},
  ): void {
    const { matchId, matchVersion, stateVersion, updatedAt, recordJson } = row;
    const bounded = Boolean(options.actionPersistence || options.connection);
    const counts: JournalState = {
      publicEventCount: row.publicEventCount,
      engineEventCount: row.engineEventCount,
      engineEventGeneration: row.engineEventGeneration,
      actionReceiptCount: row.actionReceiptCount,
      aiDecisionTraceCount: row.aiDecisionTraceCount,
    };
    if (
      matchVersion !== record.match?.matchVersion ||
      (record.gameState?.stateVersion ?? null) !== stateVersion ||
      Object.values(counts).some((count) => !Number.isSafeInteger(count) || count < 0)
    ) throw invalidStoredGameState("Gespeicherte Matchversion oder Journalgröße ist ungültig.");
    if (options.connection)
      record[CONNECTION_BASELINE] = { matchVersion, stateVersion, updatedAt, recordJson };
    let engineEventLog: GameEvent[] | undefined;

    {
      const sessions = this.db
        .prepare(
          "SELECT session_id AS sessionId, side, display_name AS displayName, session_token_hash AS sessionTokenHash, reconnect_token_hash AS reconnectTokenHash, connected, created_at AS createdAt, last_seen_at AS lastSeenAt FROM sessions WHERE match_id = ? ORDER BY created_at ASC",
        )
        .all(matchId) as Array<{
        sessionId: string;
        side: StoredMatch["sessions"][number]["side"];
        displayName: string;
        sessionTokenHash: string;
        reconnectTokenHash: string;
        connected: number;
        createdAt: string;
        lastSeenAt: string;
      }>;
      record.sessions = sessions.map((session) => ({
        ...session,
        matchId,
        connected: session.connected === 1,
      }));
    }

    {
      const tokens = this.db
        .prepare(
          "SELECT token_id AS tokenId, kind, allowed_side AS allowedSide, token_hash AS tokenHash, created_at AS createdAt, expires_at AS expiresAt, revoked_at AS revokedAt, used_at AS usedAt FROM tokens WHERE match_id = ? ORDER BY created_at ASC",
        )
        .all(matchId) as Array<StoredMatch["tokens"][number]>;
      record.tokens = tokens.map((token) => ({ ...token, matchId }));
    }

    {
      const events = this.db.prepare(
        bounded
          ? `SELECT * FROM (
               SELECT event_id AS eventId, event_index AS eventIndex,
                 state_version_before AS stateVersionBefore, state_version_after AS stateVersionAfter,
                 state_hash_after AS stateHashAfter, public_payload_json AS publicPayloadJson,
                 history_json AS historyJson, private_payload_local_only AS privatePayloadLocalOnly,
                 hidden_info_barrier AS hiddenInfoBarrier
               FROM events WHERE match_id = ? ORDER BY event_index DESC LIMIT ?
             ) ORDER BY eventIndex ASC`
          : `SELECT event_id AS eventId, event_index AS eventIndex,
               state_version_before AS stateVersionBefore, state_version_after AS stateVersionAfter,
               state_hash_after AS stateHashAfter, public_payload_json AS publicPayloadJson,
               history_json AS historyJson, private_payload_local_only AS privatePayloadLocalOnly,
               hidden_info_barrier AS hiddenInfoBarrier
             FROM events WHERE match_id = ? ORDER BY event_index ASC`,
      ).all(...(bounded ? [matchId, SIDE_PAYLOAD_EVENT_TAIL_LIMIT] : [matchId])) as Array<{
        eventId: MatchEventId; eventIndex: number;
        stateVersionBefore: number; stateVersionAfter: number; stateHashAfter: string;
        publicPayloadJson: string; historyJson: string;
        privatePayloadLocalOnly: number; hiddenInfoBarrier: number;
      }>;
      validateJournalWindow(events, counts.publicEventCount, bounded ? SIDE_PAYLOAD_EVENT_TAIL_LIMIT : counts.publicEventCount);
      const histories = events.map((event) => decodePublicEventHistory(event.historyJson, event.eventIndex));
      const publicEvents = events.map(decodeStoredPublicEvent);
      for (let index = 0; index < events.length; index += 1) {
        const history = histories[index]!;
        const visible = publicEvents[index]!;
        if (options.connection && needsGripReceipt(visible)) {
          const receipt = this.readConnectionGripReceipt(matchId, visible, events[index]!.stateHashAfter);
          (record.connectionGripReceipts ??= new Map()).set(visible.eventId, receipt);
        }
        const next = advancePublicEventHistory(history.before, publicEvents[index]!);
        if (
          JSON.stringify(next.stored.context) !== JSON.stringify(history.context) ||
          (index + 1 < events.length && JSON.stringify(next.after) !== JSON.stringify(histories[index + 1]!.before)) ||
          (events[index]!.eventIndex === 0 && JSON.stringify(history.before) !== JSON.stringify(initialPublicEventHistory()))
        ) throw invalidStoredGameState("Die gespeicherte Ereignisfortsetzung ist nicht konsistent.");
      }
      if (bounded)
        record.publicHistoryPrefix = histories[0]?.before ?? initialPublicEventHistory();
      record.eventLog = events.map((event, index) => ({
        matchId, eventId: event.eventId,
        stateVersionBefore: Number(event.stateVersionBefore),
        stateVersionAfter: Number(event.stateVersionAfter),
        stateHashAfter: event.stateHashAfter,
        publicPayload: publicEvents[index]!,
        privatePayloadLocalOnly: event.privatePayloadLocalOnly === 1,
        hiddenInfoBarrier: event.hiddenInfoBarrier === 1,
        history: histories[index]!,
      }));
    }

    if (!options.connection) {
      const boundedEngine = bounded && record.match.mode === "human_vs_human";
      const useCache = options.actionPersistence !== undefined && hasLiveAiJournal(record);
      const events = this.readEngineEvents(matchId, counts, boundedEngine, useCache);
      if (events.length > 0) engineEventLog = events;
      if (record.gameState) record.gameState.eventLog = events;
    }

    // Older records lack the latched bit. Derive only from the actual
    // authoritative Engine journal; connection loads otherwise omit it.
    if (record.gameState && record.match.status === "active" && humanAiPlayerSide(record.match.mode) &&
        record.match.humanAiRegularActionStarted === undefined) {
      const events = options.connection
        ? this.readEngineEvents(matchId, counts, false, false)
        : record.gameState.eventLog;
      record.match.humanAiRegularActionStarted = hasHumanAiRegularAction(events);
    }

    record.aiDecisionTraces = bounded
      ? this.aiDecisionTraceRecordsForAction(matchId)
      : this.aiDecisionTraceRecords(matchId);
    this.hydrateAiDecisionDebug(record.eventLog, record.aiDecisionTraces);

    if (!bounded || options.actionPersistence?.idempotencyKey) {
      record.actionReceipts = this.db
        .prepare(
          options.actionPersistence
            ? "SELECT idempotency_key AS idempotencyKey, side, accepted, state_version_before AS stateVersionBefore, state_version_after AS stateVersionAfter, state_hash_after AS stateHashAfter, error_code AS errorCode FROM action_receipts WHERE match_id = ? AND side = ? AND idempotency_key = ? ORDER BY state_version_after ASC"
            : "SELECT idempotency_key AS idempotencyKey, side, accepted, state_version_before AS stateVersionBefore, state_version_after AS stateVersionAfter, state_hash_after AS stateHashAfter, error_code AS errorCode FROM action_receipts WHERE match_id = ? ORDER BY state_version_after ASC",
        )
        .all(
          ...(options.actionPersistence?.idempotencyKey
            ? [
                matchId,
                options.actionPersistence.side,
                options.actionPersistence.idempotencyKey,
              ]
            : options.actionPersistence
              ? [matchId, options.actionPersistence.side, null]
              : [matchId]),
        )
        .map((receipt) => {
          const row = receipt as {
            idempotencyKey: string;
            side: StoredMatch["actionReceipts"][number]["side"];
            accepted: number;
            stateVersionBefore: number;
            stateVersionAfter: number;
            stateHashAfter: string;
            errorCode?: string;
          };
          return {
            idempotencyKey: row.idempotencyKey,
            matchId,
            side: row.side,
            accepted: row.accepted === 1,
            stateVersionBefore: Number(row.stateVersionBefore),
            stateVersionAfter: Number(row.stateVersionAfter),
            stateHashAfter: row.stateHashAfter,
            ...(row.errorCode ? { errorCode: row.errorCode } : {}),
          };
        });
    }

    if (options.includeStateSnapshots === false) {
      record.stateSnapshots = [];
      record[PARTIAL_STATE_SNAPSHOTS] = true;
    } else {
      record.stateSnapshots = this.db
        .prepare(
          "SELECT snapshot_id AS snapshotId, state_version AS stateVersion, match_version AS matchVersion, state_hash AS stateHash, game_state_json AS gameStateJson, created_at AS createdAt, hidden_info_barrier AS hiddenInfoBarrier FROM state_snapshots WHERE match_id = ? ORDER BY state_version ASC",
        )
        .all(matchId)
        .map((snapshot) => {
          const row = snapshot as {
            snapshotId: StateSnapshotId;
            stateVersion: number;
            matchVersion: number;
            stateHash: string;
            gameStateJson: string;
            createdAt: string;
            hiddenInfoBarrier: number;
          };
          const gameState = hydrateSnapshotGameState(
            decodeStoredGameState(row.gameStateJson),
            engineEventLog,
          );
          checkSuspendedState(gameState, gameState.eventLog.at(-1), row);
          return {
            snapshotId: row.snapshotId,
            matchId,
            stateVersion: Number(row.stateVersion),
            matchVersion: Number(row.matchVersion),
            stateHash: row.stateHash,
            gameState,
            createdAt: row.createdAt,
            hiddenInfoBarrier: row.hiddenInfoBarrier === 1,
          };
        });
    }

    if (!bounded) {
      record.undoSnapshots = this.db
        .prepare(
          "SELECT undo_request_id AS undoRequestId, target_event_id AS targetEventId, snapshot_id AS snapshotId, requested_by AS requestedBy, status, hidden_info_safe AS hiddenInfoSafe FROM undo_snapshots WHERE match_id = ?",
        )
        .all(matchId)
        .map((snapshot) => {
          const row = snapshot as {
            undoRequestId: string;
            targetEventId: MatchEventId;
            snapshotId: StateSnapshotId | null;
            requestedBy: StoredMatch["undoSnapshots"][number]["requestedBy"];
            status: StoredMatch["undoSnapshots"][number]["status"];
            hiddenInfoSafe: number;
          };
          return { ...row, matchId, hiddenInfoSafe: row.hiddenInfoSafe === 1 };
        });
    }

    {
      const row = this.db
        .prepare(
          "SELECT pending_undo_json AS pendingUndoJson FROM pending_undo WHERE match_id = ?",
        )
        .get(matchId) as { pendingUndoJson?: string } | undefined;
      if (row?.pendingUndoJson) {
        const pendingUndo = JSON.parse(
          row.pendingUndoJson,
        ) as StoredMatch["pendingUndo"];
        if (pendingUndo) record.pendingUndo = pendingUndo;
        else delete record.pendingUndo;
      } else delete record.pendingUndo;
    }

    {
      const row = this.db
        .prepare(
          "SELECT private_deck_snapshots_json AS privateDeckSnapshotsJson FROM private_deck_snapshots WHERE match_id = ?",
        )
        .get(matchId) as { privateDeckSnapshotsJson?: string } | undefined;
      if (row?.privateDeckSnapshotsJson) {
        loadPrivateDeckSnapshots(record,row.privateDeckSnapshotsJson);
      }
    }

    {
      const row = this.db
        .prepare(
          "SELECT start_lobby_json AS startLobbyJson FROM start_lobbies WHERE match_id = ?",
        )
        .get(matchId) as { startLobbyJson?: string } | undefined;
      if (row?.startLobbyJson) {
        const startLobby = JSON.parse(
          row.startLobbyJson,
        ) as StoredMatch["startLobby"];
        if (startLobby) record.startLobby = startLobby;
        else delete record.startLobby;
      } else delete record.startLobby;
    }

    const foundTraceCount = record.aiDecisionTraces.length;
    if (bounded
      ? record.actionReceipts.length > counts.actionReceiptCount || foundTraceCount > counts.aiDecisionTraceCount
      : record.actionReceipts.length !== counts.actionReceiptCount || foundTraceCount !== counts.aiDecisionTraceCount
    ) throw invalidStoredGameState("Das gespeicherte Receipt- oder KI-Trace-Journal passt nicht zur Journalgröße.");

    if (bounded && record.gameState) {
      record.actionPersistenceBaseline = {
        expectedMatchVersion: matchVersion,
        expectedStateVersion: record.gameState.stateVersion,
        ...counts,
        loadedPublicEventCount: record.eventLog.length,
        loadedEngineEventCount: record.gameState.eventLog.length,
        loadedActionReceiptCount: record.actionReceipts.length,
        loadedAiDecisionTraceCount: record.aiDecisionTraces?.length ?? 0,
      };
    }
  }

  // Primary-key lookup inside the same read transaction as the public tail.
  // Never load the full event or another private field for a connection.
  private readConnectionGripReceipt(
    matchId: string,
    event: PublicEvent,
    stateHashAfter: string,
  ): ConnectionGripReceipt {
    const row = this.db.prepare(`
      SELECT json_extract(event_json, '$.privatePayload.corp.forcedGripReveals',
                                     '$.privatePayload.runner.forcedGripReveals',
                                     '$.privatePayload.runner.runnerDamageLosses') AS receipts
      FROM engine_events WHERE match_id = ? AND event_id = ?
        AND json_extract(event_json, '$.stateHashAfter') = ?
        AND json_extract(event_json, '$.type') = ?
        AND json_extract(event_json, '$.stateVersionBefore') = ?
        AND json_extract(event_json, '$.stateVersionAfter') = ?
    `).get(matchId, event.eventId, stateHashAfter, event.type, event.stateVersionBefore,
      event.stateVersionAfter) as { receipts: string } | undefined;
    if (!row) throw invalidStoredGameState("Die private Handkarteninformation hat kein passendes Ereignis.");
    const [corp, runner, losses] = JSON.parse(row.receipts) as [unknown, unknown, unknown];
    return {
      eventId: event.eventId, type: event.type, stateHashAfter,
      stateVersionBefore: event.stateVersionBefore, stateVersionAfter: event.stateVersionAfter,
      ...(event.historyRevision !== undefined ? { historyRevision: event.historyRevision } : {}),
      privatePayload: {
        corp: { forcedGripReveals: corp },
        runner: { forcedGripReveals: runner, ...(losses !== null ? { runnerDamageLosses: losses } : {}) },
      },
    };
  }

  private readEngineEvents(
    matchId: string,
    journal: JournalState,
    bounded: boolean,
    useCache: boolean,
  ): GameEvent[] {
    const cached = useCache ? this.engineJournalCache.get(matchId) : undefined;
    const prefix = cached?.generation === journal.engineEventGeneration
      ? cached.events
      : [];
    const nextIndex = prefix.length;
    if (nextIndex > journal.engineEventCount)
      throw invalidStoredGameState("Das Engine-Journal wurde ohne neue Generation gekürzt.");
    const limit = bounded ? SIDE_PAYLOAD_EVENT_TAIL_LIMIT : journal.engineEventCount - nextIndex;
    if (cached?.generation === journal.engineEventGeneration && limit === 0)
      return prefix.slice();

    const rows = this.db.prepare(
      bounded
        ? `SELECT * FROM (SELECT event_id AS eventId, event_index AS eventIndex, event_json AS eventJson
            FROM engine_events WHERE match_id = ? ORDER BY event_index DESC LIMIT ?)
           ORDER BY eventIndex ASC`
        : `SELECT event_id AS eventId, event_index AS eventIndex, event_json AS eventJson
           FROM engine_events WHERE match_id = ? AND event_index >= ? ORDER BY event_index ASC`,
    ).all(matchId, bounded ? limit : nextIndex) as Array<StoredEngineEventRow & { eventIndex: number }>;
    validateJournalWindow(rows, journal.engineEventCount, limit);
    const events = rows.map(decodeStoredEngineEvent);
    if (!useCache) return events;
    for (const event of events) freezeStoredEngineEvent(event);
    return prefix.concat(events);
  }

  private rememberEngineJournal(
    matchId: string,
    generation: number,
    events: GameEvent[],
  ): void {
    const previous = this.engineJournalCache.get(matchId);
    this.engineJournalCache.delete(matchId);
    this.engineJournalCache.set(matchId, {
      generation,
      events: previous?.generation === generation && previous.events.length === events.length
        ? previous.events
        : events.slice(),
    });
    if (this.engineJournalCache.size > MAX_CACHED_ENGINE_JOURNALS) {
      const oldest = this.engineJournalCache.keys().next();
      if (!oldest.done) this.engineJournalCache.delete(oldest.value);
    }
  }

  private saveRecord(record: StoredMatch): void {
    if (record.publicHistoryPrefix)
      throw new StorageError("stored_match_invalid", "Ein begrenzter Aktionsload benötigt Delta-Persistenz.");
    dedupeStateSnapshots(record);
    const matchId = record.match.matchId;
    const stateVersion = record.gameState?.stateVersion ?? null;
    const stateHash = record.gameState ? hashState(record.gameState) : null;
    const partialStateSnapshots =
      (record as StoredMatchWithStorageFlags)[PARTIAL_STATE_SNAPSHOTS] === true;
    this.db
      .prepare(
        `INSERT INTO matches
          (match_id, status, mode, match_version, seed, baseline_json, settings_json, lifecycle_json, record_json, state_version, state_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` +
          ` ON CONFLICT(match_id) DO UPDATE SET
            status = excluded.status,
            mode = excluded.mode,
            match_version = excluded.match_version,
            seed = excluded.seed,
            baseline_json = excluded.baseline_json,
            settings_json = excluded.settings_json,
            lifecycle_json = excluded.lifecycle_json,
            record_json = excluded.record_json,
            state_version = excluded.state_version,
            state_hash = excluded.state_hash,
            updated_at = excluded.updated_at`,
      )
      .run(
        matchId,
        record.match.status,
        record.match.mode,
        record.match.matchVersion,
        record.match.seed ?? null,
        JSON.stringify(record.match.baseline),
        JSON.stringify(record.match.settings),
        toJson(record.lifecycleResult),
        JSON.stringify(compactRecordForStorage(record)),
        stateVersion,
        stateHash,
        record.match.createdAt,
        record.match.updatedAt,
      );

    for (const table of [
      "sessions",
      "tokens",
      "undo_snapshots",
      "pending_undo",
      "private_deck_snapshots",
      "start_lobbies",
    ]) {
      this.db.prepare(`DELETE FROM ${table} WHERE match_id = ?`).run(matchId);
    }

    const insertSession = this.db.prepare(
      `INSERT INTO sessions (match_id, session_id, side, display_name, session_token_hash, reconnect_token_hash, connected, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const session of record.sessions) {
      insertSession.run(
        matchId,
        session.sessionId,
        session.side,
        session.displayName,
        session.sessionTokenHash,
        session.reconnectTokenHash,
        session.connected ? 1 : 0,
        session.createdAt,
        session.lastSeenAt,
      );
    }

    const insertToken = this.db.prepare(
      `INSERT INTO tokens (match_id, token_id, kind, allowed_side, token_hash, created_at, expires_at, revoked_at, used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const token of record.tokens) {
      insertToken.run(
        matchId,
        token.tokenId,
        token.kind,
        token.allowedSide,
        token.tokenHash,
        token.createdAt,
        token.expiresAt ?? null,
        token.revokedAt ?? null,
        token.usedAt ?? null,
      );
    }

    this.db
      .prepare(
        `INSERT INTO game_states (match_id, state_version, state_hash, game_state_json)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(match_id) DO UPDATE SET
           state_version = excluded.state_version,
           state_hash = excluded.state_hash,
           game_state_json = excluded.game_state_json`,
      )
      .run(
        matchId,
        stateVersion,
        stateHash,
        toJson(gameStateForStorage(record.gameState)),
      );

    this.syncPublicEvents(matchId, record.eventLog);
    this.syncEngineEvents(matchId, record.gameState?.eventLog ?? []);
    this.syncAiDecisionTraces(matchId, record.aiDecisionTraces ?? []);
    this.syncActionReceipts(matchId, record.actionReceipts);

    const insertStateSnapshot = this.db.prepare(
      `INSERT INTO state_snapshots (match_id, snapshot_id, state_version, match_version, state_hash, game_state_json, created_at, hidden_info_barrier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const existingSnapshotIds = new Set(
      (
        this.db
          .prepare(
            "SELECT snapshot_id AS snapshotId FROM state_snapshots WHERE match_id = ?",
          )
          .all(matchId) as Array<{ snapshotId: StateSnapshotId }>
      ).map((row) => row.snapshotId),
    );
    if (!partialStateSnapshots) {
      const retainedIds = new Set(
        record.stateSnapshots.map((snapshot) => snapshot.snapshotId),
      );
      const deleteSnapshot = this.db.prepare(
        "DELETE FROM state_snapshots WHERE match_id = ? AND snapshot_id = ?",
      );
      for (const id of existingSnapshotIds) {
        if (!retainedIds.has(id)) deleteSnapshot.run(matchId, id);
      }
    }
    for (const snapshot of record.stateSnapshots) {
      if (existingSnapshotIds.has(snapshot.snapshotId)) continue;
      // The Runner AI can resolve its mulligan before the first save.
      // Bind the decks exactly when we persist the initial snapshot.
      if (
        this.performanceTarget &&
        snapshot.snapshotId === INITIAL_STATE_SNAPSHOT_ID
      )
        this.db
          .prepare(
            `INSERT INTO performance_origins(match_id,revision,channel,purpose,decks)
              VALUES(?,?,?,?,?) ON CONFLICT(match_id) DO NOTHING`,
          )
          .run(
            matchId,
            this.performanceTarget.revision,
            this.performanceTarget.channel,
            this.performanceTarget.purpose ?? "play",
            JSON.stringify(captureDeckVersions(record, snapshot)),
          );
      insertStateSnapshot.run(
        matchId,
        snapshot.snapshotId,
        snapshot.stateVersion,
        snapshot.matchVersion,
        snapshot.stateHash,
        JSON.stringify(gameStateForStorage(snapshot.gameState)),
        snapshot.createdAt,
        snapshot.hiddenInfoBarrier ? 1 : 0,
      );
    }

    const insertUndoSnapshot = this.db.prepare(
      `INSERT INTO undo_snapshots (match_id, undo_request_id, target_event_id, snapshot_id, requested_by, status, hidden_info_safe)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const snapshot of record.undoSnapshots) {
      insertUndoSnapshot.run(
        matchId,
        snapshot.undoRequestId,
        snapshot.targetEventId,
        snapshot.snapshotId,
        snapshot.requestedBy,
        snapshot.status,
        snapshot.hiddenInfoSafe ? 1 : 0,
      );
    }

    if (record.pendingUndo)
      this.db
        .prepare(
          "INSERT INTO pending_undo (match_id, pending_undo_json) VALUES (?, ?)",
        )
        .run(matchId, JSON.stringify(record.pendingUndo));
    if (record.privateDeckSnapshots || record.privateSealedSolo)
      this.db
        .prepare(
          "INSERT INTO private_deck_snapshots (match_id, private_deck_snapshots_json) VALUES (?, ?)",
        )
        .run(matchId, JSON.stringify(record.privateSealedSolo
          ? {sealedSolo:record.privateSealedSolo} : record.privateDeckSnapshots));
    if (record.startLobby)
      this.db
        .prepare(
          "INSERT INTO start_lobbies (match_id, start_lobby_json) VALUES (?, ?)",
        )
        .run(matchId, JSON.stringify(record.startLobby));
  }

  private saveActionDeltaRecord(
    record: StoredMatch,
    actionState: PreparedActionState,
    expectedConnection?: Pick<MatchStateRow, "recordJson" | "updatedAt">,
  ): void {
    const baseline = record.actionPersistenceBaseline;
    if (!baseline)
      throw new StorageError(
        "stored_match_invalid",
        "Delta-Persistenz benötigt eine verifizierte Lade-Baseline.",
      );
    const matchId = record.match.matchId;
    const engineEvents = record.gameState.eventLog;
    const traces = record.aiDecisionTraces ?? [];
    if (
      record.eventLog.length < baseline.loadedPublicEventCount ||
      engineEvents.length < baseline.loadedEngineEventCount ||
      (record.publicHistoryPrefix?.eventCount ?? 0) + baseline.loadedPublicEventCount !== baseline.publicEventCount ||
      record.actionReceipts.length < baseline.loadedActionReceiptCount ||
      traces.length < baseline.loadedAiDecisionTraceCount
    ) {
      throw new StorageError(
        "stored_match_invalid",
        "Delta-Persistenz darf bestehende Historie nicht verkürzen.",
      );
    }

    const persisted = this.db
      .prepare(
        `SELECT m.match_version AS matchVersion, m.state_version AS stateVersion, m.updated_at AS updatedAt,
           ${SELECT_JOURNAL_STATE}
         FROM matches m LEFT JOIN match_journal_counts jc ON jc.match_id = m.match_id
         WHERE m.match_id = @matchId AND (@recordJson IS NULL OR m.record_json = @recordJson)`,
      )
      .get({ matchId, recordJson: expectedConnection?.recordJson ?? null }) as
      | (JournalState & {
          matchVersion: number;
          stateVersion: number;
          updatedAt: string;
        })
      | undefined;
    if (
      !persisted ||
      persisted.matchVersion !== baseline.expectedMatchVersion ||
      persisted.stateVersion !== baseline.expectedStateVersion ||
      (expectedConnection !== undefined && persisted.updatedAt !== expectedConnection.updatedAt) ||
      persisted.publicEventCount !== baseline.publicEventCount ||
      persisted.engineEventCount !== baseline.engineEventCount ||
      persisted.engineEventGeneration !== baseline.engineEventGeneration ||
      persisted.actionReceiptCount !== baseline.actionReceiptCount ||
      persisted.aiDecisionTraceCount !== baseline.aiDecisionTraceCount
    ) {
      throw new StorageError(
        "action_persistence_conflict",
        "Matchhistorie wurde seit dem Aktionsload verändert.",
      );
    }

    if (baseline.loadedPublicEventCount > 0) {
      const firstLoaded = this.db.prepare(
        "SELECT history_json AS historyJson FROM events WHERE match_id = ? AND event_index = ?",
      ).get(matchId, baseline.publicEventCount - baseline.loadedPublicEventCount) as { historyJson: string } | undefined;
      if (!firstLoaded || JSON.stringify(decodePublicEventHistory(
        firstLoaded.historyJson, baseline.publicEventCount - baseline.loadedPublicEventCount,
      ).before) !== JSON.stringify(record.publicHistoryPrefix ?? initialPublicEventHistory()))
        throw new StorageError("action_persistence_conflict", "Das geladene Ereignispräfix ist nicht mehr konsistent.");
    }
    const stateVersion = record.gameState.stateVersion;
    const stateHash = actionState.stateHash;
    const matchUpdate = this.db
      .prepare(
        `UPDATE matches SET
           status = ?, mode = ?, match_version = ?, seed = ?, baseline_json = ?, settings_json = ?, lifecycle_json = ?,
           record_json = ?, state_version = ?, state_hash = ?, updated_at = ?
         WHERE match_id = ? AND match_version = ? AND state_version = ?`,
      )
      .run(
        record.match.status,
        record.match.mode,
        record.match.matchVersion,
        record.match.seed ?? null,
        JSON.stringify(record.match.baseline),
        JSON.stringify(record.match.settings),
        toJson(record.lifecycleResult),
        JSON.stringify(compactRecordForStorage(record)),
        stateVersion,
        stateHash,
        record.match.updatedAt,
        matchId,
        baseline.expectedMatchVersion,
        baseline.expectedStateVersion,
      ) as { changes?: number | bigint };
    if (Number(matchUpdate.changes ?? 0) !== 1) {
      throw new StorageError(
        "action_persistence_conflict",
        "Matchzustand wurde seit dem Aktionsload verändert.",
      );
    }
    const gameStateUpdate = this.db
      .prepare(
        `UPDATE game_states SET state_version = ?, state_hash = ?, game_state_json = ?
         WHERE match_id = ? AND state_version = ?`,
      )
      .run(
        stateVersion,
        stateHash,
        actionState.gameStateJson,
        matchId,
        baseline.expectedStateVersion,
      ) as { changes?: number | bigint };
    if (Number(gameStateUpdate.changes ?? 0) !== 1) {
      throw new StorageError(
        "action_persistence_conflict",
        "Engine-Zustand wurde seit dem Aktionsload verändert.",
      );
    }

    const insertEvent = this.db.prepare(
      `INSERT INTO events
       (match_id, event_id, event_index, state_version_before, state_version_after, state_hash_after, public_payload_json, history_json, private_payload_local_only, hidden_info_barrier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    let publicHistory = record.publicHistoryPrefix ?? initialPublicEventHistory();
    const publicHistories = record.eventLog.map((event) => {
      const next = advancePublicEventHistory(publicHistory, event.publicPayload);
      publicHistory = next.after;
      event.history = next.stored;
      return next.stored;
    });
    record.eventLog
      .slice(baseline.loadedPublicEventCount)
      .forEach((event, offset) => {
        insertEvent.run(
          matchId,
          event.eventId,
          baseline.publicEventCount + offset,
          event.stateVersionBefore,
          event.stateVersionAfter,
          event.stateHashAfter,
          JSON.stringify(publicEventForStorage(event.publicPayload)),
          JSON.stringify(publicHistories[baseline.loadedPublicEventCount + offset]),
          event.privatePayloadLocalOnly ? 1 : 0,
          event.hiddenInfoBarrier ? 1 : 0,
        );
      });

    const insertEngineEvent = this.db.prepare(
      "INSERT INTO engine_events (match_id, event_id, event_index, event_json) VALUES (?, ?, ?, ?)",
    );
    engineEvents.slice(baseline.loadedEngineEventCount).forEach((event, offset) => {
      insertEngineEvent.run(
        matchId,
        event.eventId,
        baseline.engineEventCount + offset,
        JSON.stringify(engineEventForStorage(event)),
      );
    });

    const insertTrace = this.db.prepare(
      `INSERT INTO ai_decision_traces
       (match_id, event_id, state_version, match_version, side, turn, decision_index, selected_action_id, selected_action_type, plan_kind, score, confidence, created_at, schema_version, trace_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const trace of traces.slice(baseline.loadedAiDecisionTraceCount)) {
      insertTrace.run(
        matchId,
        trace.eventId,
        trace.stateVersion,
        trace.matchVersion,
        trace.side,
        trace.turn,
        trace.decisionIndex,
        trace.selectedActionId ?? null,
        trace.selectedActionType ?? null,
        trace.planKind ?? null,
        trace.score ?? null,
        trace.confidence ?? null,
        trace.createdAt,
        trace.schemaVersion,
        JSON.stringify(trace.traceJson),
      );
    }

    const insertReceipt = this.db.prepare(
      `INSERT INTO action_receipts (match_id, idempotency_key, side, accepted, state_version_before, state_version_after, state_hash_after, error_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const receipt of record.actionReceipts.slice(
      baseline.loadedActionReceiptCount,
    )) {
      insertReceipt.run(
        matchId,
        receipt.idempotencyKey,
        receipt.side,
        receipt.accepted ? 1 : 0,
        receipt.stateVersionBefore,
        receipt.stateVersionAfter,
        receipt.stateHashAfter,
        receipt.errorCode ?? null,
      );
    }

    const insertStateSnapshot = this.db.prepare(
      `INSERT INTO state_snapshots (match_id, snapshot_id, state_version, match_version, state_hash, game_state_json, created_at, hidden_info_barrier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(match_id, snapshot_id) DO NOTHING`,
    );
    for (const { snapshot, gameStateJson } of actionState.snapshots) {
      insertStateSnapshot.run(
        matchId,
        snapshot.snapshotId,
        snapshot.stateVersion,
        snapshot.matchVersion,
        snapshot.stateHash,
        gameStateJson,
        snapshot.createdAt,
        snapshot.hiddenInfoBarrier ? 1 : 0,
      );
    }

    const updateToken = this.db.prepare(
      `UPDATE tokens SET kind = ?, allowed_side = ?, token_hash = ?, created_at = ?, expires_at = ?, revoked_at = ?, used_at = ?
       WHERE match_id = ? AND token_id = ?`,
    );
    for (const token of record.tokens) {
      const result = updateToken.run(
        token.kind,
        token.allowedSide,
        token.tokenHash,
        token.createdAt,
        token.expiresAt ?? null,
        token.revokedAt ?? null,
        token.usedAt ?? null,
        matchId,
        token.tokenId,
      ) as { changes?: number | bigint };
      if (Number(result.changes ?? 0) !== 1)
        throw new StorageError(
          "action_persistence_conflict",
          "Match-Tokenbestand ist nicht mehr konsistent.",
        );
    }

    this.db.prepare("DELETE FROM pending_undo WHERE match_id = ?").run(matchId);
    if (record.pendingUndo) {
      this.db
        .prepare(
          "INSERT INTO pending_undo (match_id, pending_undo_json) VALUES (?, ?)",
        )
        .run(matchId, JSON.stringify(record.pendingUndo));
    }
  }

  private syncPublicEvents(
    matchId: string,
    events: StoredMatch["eventLog"],
  ): void {
    const eventIds = events.map((event) => event.eventId);
    this.truncateEventTable("events", matchId, eventIds);
    const prefixLength = this.existingContiguousEventPrefixLength(
      "events",
      matchId,
      eventIds,
    );
    this.truncateEventTable("events", matchId, eventIds.slice(0, prefixLength));
    const insertEvent = this.db.prepare(
      `INSERT INTO events
       (match_id, event_id, event_index, state_version_before, state_version_after, state_hash_after, public_payload_json, history_json, private_payload_local_only, hidden_info_barrier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    let publicHistory = initialPublicEventHistory();
    const publicHistories = events.map((event) => {
      const next = advancePublicEventHistory(publicHistory, event.publicPayload);
      publicHistory = next.after;
      event.history = next.stored;
      return next.stored;
    });
    events.slice(prefixLength).forEach((event, offset) => {
      const index = prefixLength + offset;
      insertEvent.run(
        matchId,
        event.eventId,
        index,
        event.stateVersionBefore,
        event.stateVersionAfter,
        event.stateHashAfter,
        JSON.stringify(publicEventForStorage(event.publicPayload)),
        JSON.stringify(publicHistories[index]),
        event.privatePayloadLocalOnly ? 1 : 0,
        event.hiddenInfoBarrier ? 1 : 0,
      );
    });
  }

  private syncEngineEvents(matchId: string, events: GameEvent[]): void {
    const eventIds = events.map((event) => event.eventId);
    this.truncateEventTable("engine_events", matchId, eventIds);
    const prefixLength = this.existingContiguousEventPrefixLength(
      "engine_events",
      matchId,
      eventIds,
    );
    this.truncateEventTable(
      "engine_events",
      matchId,
      eventIds.slice(0, prefixLength),
    );
    const insertEngineEvent = this.db.prepare(
      `INSERT INTO engine_events (match_id, event_id, event_index, event_json)
       VALUES (?, ?, ?, ?)`,
    );
    events.slice(prefixLength).forEach((event, offset) => {
      const index = prefixLength + offset;
      insertEngineEvent.run(
        matchId,
        event.eventId,
        index,
        JSON.stringify(engineEventForStorage(event)),
      );
    });
  }

  private syncAiDecisionTraces(
    matchId: string,
    traces: AiDecisionTraceRecord[],
  ): void {
    const decisionIndexes = new Set(traces.map((trace) => trace.decisionIndex));
    const existingDecisionIndexes = new Set(
      (
        this.db
          .prepare(
            "SELECT decision_index AS decisionIndex FROM ai_decision_traces WHERE match_id = ?",
          )
          .all(matchId) as Array<{ decisionIndex: number }>
      ).map((row) => row.decisionIndex),
    );
    const deleteTrace = this.db.prepare(
      "DELETE FROM ai_decision_traces WHERE match_id = ? AND decision_index = ?",
    );
    for (const decisionIndex of existingDecisionIndexes) {
      if (!decisionIndexes.has(decisionIndex)) deleteTrace.run(matchId, decisionIndex);
    }
    if (traces.length === 0) return;
    const insertTrace = this.db.prepare(
      `INSERT INTO ai_decision_traces
       (match_id, event_id, state_version, match_version, side, turn, decision_index, selected_action_id, selected_action_type, plan_kind, score, confidence, created_at, schema_version, trace_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const trace of traces) {
      if (existingDecisionIndexes.has(trace.decisionIndex)) continue;
      insertTrace.run(
        matchId,
        trace.eventId,
        trace.stateVersion,
        trace.matchVersion,
        trace.side,
        trace.turn,
        trace.decisionIndex,
        trace.selectedActionId ?? null,
        trace.selectedActionType ?? null,
        trace.planKind ?? null,
        trace.score ?? null,
        trace.confidence ?? null,
        trace.createdAt,
        trace.schemaVersion,
        JSON.stringify(trace.traceJson),
      );
    }
  }

  private syncActionReceipts(
    matchId: string,
    receipts: StoredMatch["actionReceipts"],
  ): void {
    const receiptKey = (receipt: {
      idempotencyKey: string;
      side: string;
    }): string => `${receipt.side}\u0000${receipt.idempotencyKey}`;
    const receiptKeys = new Set(receipts.map(receiptKey));
    const existingReceipts = this.db
      .prepare(
        "SELECT idempotency_key AS idempotencyKey, side FROM action_receipts WHERE match_id = ?",
      )
      .all(matchId) as Array<{ idempotencyKey: string; side: string }>;
    const existingReceiptKeys = new Set(existingReceipts.map(receiptKey));
    const deleteReceipt = this.db.prepare(
      "DELETE FROM action_receipts WHERE match_id = ? AND idempotency_key = ? AND side = ?",
    );
    for (const receipt of existingReceipts) {
      if (!receiptKeys.has(receiptKey(receipt)))
        deleteReceipt.run(matchId, receipt.idempotencyKey, receipt.side);
    }

    const insertReceipt = this.db.prepare(
      `INSERT INTO action_receipts (match_id, idempotency_key, side, accepted, state_version_before, state_version_after, state_hash_after, error_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const receipt of receipts) {
      if (existingReceiptKeys.has(receiptKey(receipt))) continue;
      insertReceipt.run(
        matchId,
        receipt.idempotencyKey,
        receipt.side,
        receipt.accepted ? 1 : 0,
        receipt.stateVersionBefore,
        receipt.stateVersionAfter,
        receipt.stateHashAfter,
        receipt.errorCode ?? null,
      );
    }
  }

  private hydrateAiDecisionDebug(
    events: StoredMatch["eventLog"],
    traces: AiDecisionTraceRecord[],
  ): void {
    const tracesByEventId = new Map(
      traces.map((trace) => [trace.eventId, trace]),
    );
    for (const event of events) {
      if (event.publicPayload.publicPayload.aiDecisionDebug !== undefined)
        continue;
      const trace = tracesByEventId.get(event.eventId);
      if (!trace) continue;
      const debug = replayDecisionDebugFromTrace(trace);
      if (!debug) continue;
      event.publicPayload = {
        ...event.publicPayload,
        publicPayload: {
          ...event.publicPayload.publicPayload,
          aiDecisionDebug: debug,
        },
      };
    }
  }

  private aiDecisionTraceRow(
    matchId: string,
    decisionIndex: number,
  ): AiDecisionTraceRow | undefined {
    return this.db
      .prepare(
        `SELECT event_id AS eventId, state_version AS stateVersion,
           match_version AS matchVersion, side, turn, decision_index AS decisionIndex,
           selected_action_id AS selectedActionId, selected_action_type AS selectedActionType,
           plan_kind AS planKind, score, confidence, created_at AS createdAt,
           schema_version AS schemaVersion, trace_json AS traceJson
         FROM ai_decision_traces WHERE match_id = ? AND decision_index = ?`,
      )
      .get(matchId, decisionIndex) as AiDecisionTraceRow | undefined;
  }

  private aiDecisionTraceRecords(
    matchId: string,
    filters: { afterDecisionIndex?: number } = {},
  ): AiDecisionTraceRecord[] {
    if (!this.tableExists("ai_decision_traces")) return [];
    const afterDecisionIndex = Number.isFinite(filters.afterDecisionIndex)
      ? Math.floor(filters.afterDecisionIndex!)
      : undefined;
    const rows = this.db
      .prepare(
        `SELECT event_id AS eventId, state_version AS stateVersion, match_version AS matchVersion, side, turn, decision_index AS decisionIndex,
          selected_action_id AS selectedActionId, selected_action_type AS selectedActionType, plan_kind AS planKind, score, confidence, created_at AS createdAt,
          schema_version AS schemaVersion, trace_json AS traceJson
         FROM ai_decision_traces
         WHERE match_id = ?
           AND (? IS NULL OR decision_index > ?)
         ORDER BY decision_index ASC`,
      )
      .all(
        matchId,
        afterDecisionIndex ?? null,
        afterDecisionIndex ?? null,
      ) as AiDecisionTraceRow[];
    return rows.map((row) => aiDecisionTraceRecordFromRow(matchId, row));
  }

  private aiDecisionTraceRecordsForAction(
    matchId: string,
  ): AiDecisionTraceRecord[] {
    const rows = this.db
      .prepare(
        `SELECT t.event_id AS eventId, t.state_version AS stateVersion, t.match_version AS matchVersion, t.side, t.turn, t.decision_index AS decisionIndex,
          t.selected_action_id AS selectedActionId, t.selected_action_type AS selectedActionType, t.plan_kind AS planKind, t.score, t.confidence, t.created_at AS createdAt,
          t.schema_version AS schemaVersion, t.trace_json AS traceJson
         FROM (
           SELECT match_id, event_id FROM events WHERE match_id = ? ORDER BY event_index DESC LIMIT ?
         ) AS tail CROSS JOIN ai_decision_traces AS t
           ON t.match_id = tail.match_id AND t.decision_index = (
             SELECT decision_index FROM ai_decision_traces
             WHERE match_id = tail.match_id AND event_id = tail.event_id
             ORDER BY decision_index DESC LIMIT 1
           )
         ORDER BY t.decision_index ASC`,
      )
      .all(
        matchId,
        SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
      ) as AiDecisionTraceRow[];
    return rows.map((row) => aiDecisionTraceRecordFromRow(matchId, row));
  }

  private truncateEventTable(
    table: "events" | "engine_events",
    matchId: string,
    eventIds: MatchEventId[],
  ): void {
    this.db
      .prepare(`DELETE FROM ${table} WHERE match_id = ? AND event_index >= ?`)
      .run(matchId, eventIds.length);
  }

  private existingContiguousEventPrefixLength(
    table: "events" | "engine_events",
    matchId: string,
    eventIds: MatchEventId[],
  ): number {
    const rows = this.db
      .prepare(
        `SELECT event_id AS eventId, event_index AS eventIndex FROM ${table} WHERE match_id = ? AND event_index < ? ORDER BY event_index ASC`,
      )
      .all(matchId, eventIds.length) as Array<{
      eventId: MatchEventId;
      eventIndex: number;
    }>;
    let prefixLength = 0;
    for (const row of rows) {
      if (
        Number(row.eventIndex) !== prefixLength ||
        row.eventId !== eventIds[prefixLength]
      )
        break;
      prefixLength += 1;
    }
    return prefixLength;
  }

  private tableExists(name: string): boolean {
    const row = this.db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
      )
      .get(name) as { name?: string } | undefined;
    return row?.name === name;
  }

  private userTableCount(): number {
    const row = this.db
      .prepare(
        "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      )
      .get() as { count: number };
    return Number(row.count);
  }

  private meta(key: string): string | undefined {
    if (!this.tableExists("storage_meta")) return undefined;
    const row = this.db
      .prepare("SELECT value FROM storage_meta WHERE key = ?")
      .get(key) as { value?: string } | undefined;
    return row?.value;
  }

  private setMeta(key: string, value: string, now: string): void {
    this.db
      .prepare(
        "INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)",
      )
      .run(key, value, now);
  }

  private matchCount(): number {
    if (!this.tableExists("matches")) return 0;
    const row = this.db
      .prepare("SELECT COUNT(*) AS count FROM matches")
      .get() as { count: number };
    return Number(row.count);
  }

  private maintenanceCleanupPolicyInternal(): StorageMaintenanceCleanupPolicy {
    const raw = this.meta("maintenance_cleanup_policy_json");
    const lastRun = cleanupPolicyLastRunFromMeta(
      this.meta("maintenance_cleanup_last_run_json"),
    );
    if (raw === undefined) return defaultCleanupPolicy(lastRun);
    try {
      const parsed = JSON.parse(raw) as Partial<
        StorageMaintenanceCleanupPolicyInput & { updatedAt?: string }
      >;
      if (
        typeof parsed?.enabled !== "boolean" ||
        !Array.isArray(parsed.statuses) ||
        !parsed.statuses.length ||
        !parsed.statuses.every((status) =>
          AUTOMATIC_CLEANUP_STATUSES.includes(status),
        ) ||
        typeof parsed.olderThanDays !== "number" ||
        !Number.isInteger(parsed.olderThanDays) ||
        parsed.olderThanDays < 1 ||
        parsed.olderThanDays > 3650 ||
        (parsed.limit !== undefined &&
          (!Number.isInteger(parsed.limit) ||
            parsed.limit < 1 ||
            parsed.limit > 500)) ||
        [parsed.includeProtected, parsed.createBackup, parsed.vacuumAfter].some(
          (flag) => flag !== undefined && typeof flag !== "boolean",
        )
      )
        throw new Error("cleanup_policy_invalid");
      return normalizeCleanupPolicy(parsed, parsed.updatedAt, lastRun);
    } catch {
      throw new StorageError(
        "storage_config_invalid",
        "Die gespeicherte Cleanup-Policy ist ungültig.",
      );
    }
  }

  private recordCleanupPolicyRun(
    policy: StorageMaintenanceCleanupPolicy,
    lastRun: StorageMaintenanceCleanupPolicyLastRun,
  ): StorageMaintenanceCleanupPolicy {
    const now = lastRun.finishedAt;
    this.setMeta(
      "maintenance_cleanup_last_run_json",
      JSON.stringify(lastRun),
      now,
    );
    return { ...policy, lastRun };
  }

  private maintenanceMatchesInternal(
    filters: StorageMaintenanceMatchFilters,
    now: Date,
  ): StorageMaintenanceMatchEntry[] {
    if (!this.tableExists("matches")) return [];
    // OCTET_LENGTH reads byte counts from SQLite record metadata. LENGTH on
    // text would load every snapshot/event/trace just to count its characters.
    const rows = this.db
      .prepare(
        `WITH
          event_sizes AS (
            SELECT match_id, COUNT(*) AS event_count, COALESCE(SUM(OCTET_LENGTH(public_payload_json) + OCTET_LENGTH(history_json)), 0) AS event_payload_bytes
            FROM events
            GROUP BY match_id
          ),
          snapshot_sizes AS (
            SELECT match_id, COUNT(*) AS snapshot_count, COALESCE(SUM(OCTET_LENGTH(game_state_json)), 0) AS state_snapshot_bytes
            FROM state_snapshots
            GROUP BY match_id
          ),
          game_state_sizes AS (
            SELECT match_id, COALESCE(OCTET_LENGTH(game_state_json), 0) AS game_state_bytes
            FROM game_states
          ),
          deck_sizes AS (
            SELECT match_id, COALESCE(OCTET_LENGTH(private_deck_snapshots_json), 0) AS deck_snapshot_bytes
            FROM private_deck_snapshots
          ),
          engine_event_sizes AS (
            SELECT match_id, COALESCE(SUM(OCTET_LENGTH(event_json)), 0) AS engine_event_bytes
            FROM engine_events
            GROUP BY match_id
          ),
          ai_trace_sizes AS (
            SELECT match_id, COALESCE(SUM(OCTET_LENGTH(trace_json)), 0) AS ai_decision_trace_bytes
            FROM ai_decision_traces
            GROUP BY match_id
          ),
          pending_undo_sizes AS (
            SELECT match_id, COALESCE(OCTET_LENGTH(pending_undo_json), 0) AS pending_undo_bytes
            FROM pending_undo
          ),
          start_lobby_sizes AS (
            SELECT match_id, COALESCE(OCTET_LENGTH(start_lobby_json), 0) AS start_lobby_bytes
            FROM start_lobbies
          )
        SELECT
          m.match_id AS matchId,
          m.status AS status,
          m.mode AS mode,
          m.match_version AS matchVersion,
          m.state_version AS stateVersion,
          m.state_hash AS stateHash,
          m.record_json AS recordJson,
          m.created_at AS createdAt,
          m.updated_at AS updatedAt,
          COALESCE(OCTET_LENGTH(m.record_json), 0)
            + COALESCE(OCTET_LENGTH(m.baseline_json), 0)
            + COALESCE(OCTET_LENGTH(m.settings_json), 0)
            + COALESCE(OCTET_LENGTH(m.lifecycle_json), 0) AS matchRecordBytes,
          COALESCE(gs.game_state_bytes, 0) AS gameStateBytes,
          COALESCE(es.event_count, 0) AS eventCount,
          COALESCE(es.event_payload_bytes, 0) AS eventPayloadBytes,
          COALESCE(ss.snapshot_count, 0) AS snapshotCount,
          COALESCE(ss.state_snapshot_bytes, 0) AS stateSnapshotBytes,
          COALESCE(ds.deck_snapshot_bytes, 0) AS deckSnapshotBytes,
          COALESCE(ees.engine_event_bytes, 0) AS engineEventBytes,
          COALESCE(ats.ai_decision_trace_bytes, 0) AS aiDecisionTraceBytes,
          COALESCE(pus.pending_undo_bytes, 0) AS pendingUndoBytes,
          COALESCE(sls.start_lobby_bytes, 0) AS startLobbyBytes
        FROM matches m
        LEFT JOIN event_sizes es ON es.match_id = m.match_id
        LEFT JOIN snapshot_sizes ss ON ss.match_id = m.match_id
        LEFT JOIN game_state_sizes gs ON gs.match_id = m.match_id
        LEFT JOIN deck_sizes ds ON ds.match_id = m.match_id
        LEFT JOIN engine_event_sizes ees ON ees.match_id = m.match_id
        LEFT JOIN ai_trace_sizes ats ON ats.match_id = m.match_id
        LEFT JOIN pending_undo_sizes pus ON pus.match_id = m.match_id
        LEFT JOIN start_lobby_sizes sls ON sls.match_id = m.match_id
        ORDER BY m.updated_at DESC`,
      )
      .all() as Array<{
      matchId: string;
      status: MatchStatus;
      mode: MatchMode;
      matchVersion: number;
      stateVersion: number | null;
      stateHash: string | null;
      recordJson: string;
      createdAt: string;
      updatedAt: string;
      matchRecordBytes: number;
      gameStateBytes: number;
      eventCount: number;
      eventPayloadBytes: number;
      snapshotCount: number;
      stateSnapshotBytes: number;
      deckSnapshotBytes: number;
      engineEventBytes: number;
      aiDecisionTraceBytes: number;
      pendingUndoBytes: number;
      startLobbyBytes: number;
    }>;
    const participants = this.maintenanceParticipantsByMatch();
    const olderThanMs =
      typeof filters.olderThanDays === "number" &&
      Number.isFinite(filters.olderThanDays)
        ? Math.max(0, filters.olderThanDays) * 24 * 60 * 60 * 1000
        : undefined;
    const largerThanBytes =
      typeof filters.largerThanBytes === "number" &&
      Number.isFinite(filters.largerThanBytes)
        ? Math.max(0, filters.largerThanBytes)
        : undefined;
    const normalizedLimit =
      typeof filters.limit === "number" && Number.isFinite(filters.limit)
        ? Math.max(1, Math.min(10_000, Math.floor(filters.limit)))
        : undefined;
    const nowMs = now.getTime();
    const entries = rows.map((row): StorageMaintenanceMatchEntry => {
      const sizes = this.maintenanceSizes(row);
      const protection = retentionProtectionFromRecordJson(row.recordJson);
      return {
        matchId: row.matchId,
        status: row.status,
        terminal: isTerminalMaintenanceStatus(row.status),
        mode: row.mode,
        retentionProtected: protection.protected,
        ...(protection.protectedAt
          ? { retentionProtectedAt: protection.protectedAt }
          : {}),
        matchVersion: Number(row.matchVersion),
        ...(typeof row.stateVersion === "number"
          ? { stateVersion: row.stateVersion }
          : {}),
        ...(row.stateHash ? { stateHash: row.stateHash } : {}),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        ageSeconds: Math.max(
          0,
          Math.floor((nowMs - new Date(row.updatedAt).getTime()) / 1000),
        ),
        participants: participants.get(row.matchId) ?? [],
        eventCount: Number(row.eventCount),
        snapshotCount: Number(row.snapshotCount),
        sizes,
      };
    });
    return entries
      .filter((entry) =>
        filters.status ? entry.status === filters.status : true,
      )
      .filter((entry) =>
        typeof filters.terminal === "boolean"
          ? entry.terminal === filters.terminal
          : true,
      )
      .filter((entry) => (filters.mode ? entry.mode === filters.mode : true))
      .filter((entry) =>
        olderThanMs === undefined
          ? true
          : nowMs - new Date(entry.updatedAt).getTime() >= olderThanMs,
      )
      .filter((entry) =>
        largerThanBytes === undefined
          ? true
          : entry.sizes.approximateTotalBytes >= largerThanBytes,
      )
      .slice(0, normalizedLimit ?? entries.length);
  }

  private maintenanceParticipantsByMatch(): Map<
    string,
    StorageMaintenanceParticipant[]
  > {
    const result = new Map<string, StorageMaintenanceParticipant[]>();
    if (!this.tableExists("sessions")) return result;
    const rows = this.db
      .prepare(
        "SELECT match_id AS matchId, side, display_name AS displayName, connected, last_seen_at AS lastSeenAt FROM sessions ORDER BY created_at ASC",
      )
      .all() as Array<{
      matchId: string;
      side: "runner" | "corp";
      displayName: string;
      connected: number;
      lastSeenAt: string;
    }>;
    for (const row of rows) {
      const entries = result.get(row.matchId) ?? [];
      if (
        !entries.some(
          (entry) =>
            entry.side === row.side && entry.displayName === row.displayName,
        )
      ) {
        entries.push({
          side: row.side,
          displayName: row.displayName,
          connected: row.connected === 1,
          lastSeenAt: row.lastSeenAt,
        });
      }
      result.set(row.matchId, entries);
    }
    return result;
  }

  private maintenanceSizes(row: {
    matchRecordBytes: number;
    gameStateBytes: number;
    eventPayloadBytes: number;
    stateSnapshotBytes: number;
    deckSnapshotBytes: number;
    engineEventBytes: number;
    aiDecisionTraceBytes: number;
    pendingUndoBytes: number;
    startLobbyBytes: number;
  }): StorageMaintenanceMatchSizes {
    const matchRecordBytes = Number(row.matchRecordBytes);
    const gameStateBytes = Number(row.gameStateBytes);
    const eventPayloadBytes = Number(row.eventPayloadBytes);
    const stateSnapshotBytes = Number(row.stateSnapshotBytes);
    const deckSnapshotBytes = Number(row.deckSnapshotBytes);
    const engineEventBytes = Number(row.engineEventBytes);
    const aiDecisionTraceBytes = Number(row.aiDecisionTraceBytes);
    const pendingUndoBytes = Number(row.pendingUndoBytes);
    const startLobbyBytes = Number(row.startLobbyBytes);
    return {
      matchRecordBytes,
      gameStateBytes,
      eventPayloadBytes,
      engineEventBytes,
      stateSnapshotBytes,
      deckSnapshotBytes,
      aiDecisionTraceBytes,
      pendingUndoBytes,
      startLobbyBytes,
      approximateTotalBytes:
        matchRecordBytes +
        gameStateBytes +
        eventPayloadBytes +
        engineEventBytes +
        stateSnapshotBytes +
        deckSnapshotBytes +
        aiDecisionTraceBytes +
        pendingUndoBytes +
        startLobbyBytes,
    };
  }

  private maintenanceTableSizes(
    matches: readonly StorageMaintenanceMatchEntry[],
  ): StorageMaintenanceTableSize[] {
    // The summary already aggregated these payloads per match. Reuse that
    // exact result instead of scanning the same event/trace tables again.
    const matchSizeKeys: Partial<
      Record<string, keyof StorageMaintenanceMatchSizes>
    > = {
      matches: "matchRecordBytes",
      state_snapshots: "stateSnapshotBytes",
      game_states: "gameStateBytes",
      events: "eventPayloadBytes",
      engine_events: "engineEventBytes",
      ai_decision_traces: "aiDecisionTraceBytes",
      pending_undo: "pendingUndoBytes",
      private_deck_snapshots: "deckSnapshotBytes",
      start_lobbies: "startLobbyBytes",
    };
    const definitions = [
      {
        key: "matches",
        label: "Matches",
        table: "matches",
        expression:
          "COALESCE(SUM(OCTET_LENGTH(record_json) + OCTET_LENGTH(baseline_json) + OCTET_LENGTH(settings_json) + COALESCE(OCTET_LENGTH(lifecycle_json), 0)), 0)",
      },
      {
        key: "state_snapshots",
        label: "State Snapshots",
        table: "state_snapshots",
        expression: "COALESCE(SUM(OCTET_LENGTH(game_state_json)), 0)",
      },
      {
        key: "game_states",
        label: "Aktuelle GameStates",
        table: "game_states",
        expression: "COALESCE(SUM(OCTET_LENGTH(game_state_json)), 0)",
      },
      {
        key: "events",
        label: "Events",
        table: "events",
        expression: "COALESCE(SUM(OCTET_LENGTH(public_payload_json) + OCTET_LENGTH(history_json)), 0)",
      },
      {
        key: "engine_events",
        label: "Engine Events",
        table: "engine_events",
        expression: "COALESCE(SUM(OCTET_LENGTH(event_json)), 0)",
      },
      {
        key: "ai_decision_traces",
        label: "KI-Entscheidungstraces",
        table: "ai_decision_traces",
        expression: "COALESCE(SUM(OCTET_LENGTH(trace_json)), 0)",
      },
      {
        key: "sessions",
        label: "Sessions (redigiert)",
        table: "sessions",
        expression: "COALESCE(SUM(OCTET_LENGTH(display_name)), 0)",
      },
      {
        key: "action_receipts",
        label: "Action Receipts",
        table: "action_receipts",
        expression: "COALESCE(SUM(OCTET_LENGTH(COALESCE(error_code, ''))), 0)",
      },
      {
        key: "undo_snapshots",
        label: "Undo Snapshots",
        table: "undo_snapshots",
        expression: "COUNT(*) * 64",
      },
      {
        key: "pending_undo",
        label: "Pending Undo",
        table: "pending_undo",
        expression: "COALESCE(SUM(OCTET_LENGTH(pending_undo_json)), 0)",
      },
      {
        key: "deck_snapshots_redacted",
        label: "Deck-Snapshots (Inhalt redigiert)",
        table: "private_deck_snapshots",
        expression:
          "COALESCE(SUM(OCTET_LENGTH(private_deck_snapshots_json)), 0)",
      },
      {
        key: "start_lobbies",
        label: "Start-Lobbys",
        table: "start_lobbies",
        expression: "COALESCE(SUM(OCTET_LENGTH(start_lobby_json)), 0)",
      },
      {
        key: "account_match_participants",
        label: "Account-Matchbindungen (redigiert)",
        table: "account_match_participants",
        expression: "COUNT(*) * 64",
      },
      {
        key: "account_game_results",
        label: "Account-Spielergebnisse (redigiert)",
        table: "account_game_results",
        expression: "COUNT(*) * 160",
      },
      {
        key: "account_series_results",
        label: "Account-Serienergebnisse (redigiert)",
        table: "account_series_results",
        expression: "COUNT(*) * 160",
      },
    ] as const;
    return definitions
      .filter((definition) => this.tableExists(definition.table))
      .map((definition) => {
        const rowCount = this.db
          .prepare(`SELECT COUNT(*) AS count FROM ${definition.table}`)
          .get() as { count: number };
        const matchSizeKey = matchSizeKeys[definition.table];
        const payloadBytes = matchSizeKey
          ? matches.reduce((sum, match) => sum + match.sizes[matchSizeKey], 0)
          : Number(
              (
                this.db
                  .prepare(
                    `SELECT ${definition.expression} AS bytes FROM ${definition.table}`,
                  )
                  .get() as { bytes: number | bigint | null }
              ).bytes ?? 0,
            );
        return {
          key: definition.key,
          label: definition.label,
          rowCount: Number(rowCount.count),
          approximatePayloadBytes: payloadBytes,
        };
      });
  }

  private compactionPayloadBytes(): number {
    const recordBytes = this.tableExists("matches")
      ? scalarNumber(
          this.db
            .prepare(
              "SELECT COALESCE(SUM(LENGTH(record_json)), 0) AS value FROM matches",
            )
            .get(),
        )
      : 0;
    const gameStateBytes = this.tableExists("game_states")
      ? scalarNumber(
          this.db
            .prepare(
              "SELECT COALESCE(SUM(LENGTH(game_state_json)), 0) AS value FROM game_states",
            )
            .get(),
        )
      : 0;
    const snapshotBytes = this.tableExists("state_snapshots")
      ? scalarNumber(
          this.db
            .prepare(
              "SELECT COALESCE(SUM(LENGTH(game_state_json)), 0) AS value FROM state_snapshots",
            )
            .get(),
        )
      : 0;
    const engineEventBytes = this.tableExists("engine_events")
      ? scalarNumber(
          this.db
            .prepare(
              "SELECT COALESCE(SUM(LENGTH(event_json)), 0) AS value FROM engine_events",
            )
            .get(),
        )
      : 0;
    return recordBytes + gameStateBytes + snapshotBytes + engineEventBytes;
  }

  private maintenanceCleanupPreviewInternal(
    filters: StorageMaintenanceCleanupFilters,
    now: Date,
  ): StorageMaintenanceCleanupPreview {
    const normalized = normalizeCleanupFilters(filters);
    const statuses = new Set(normalized.statuses);
    const olderThanSeconds = normalized.olderThanMinutes * 60;
    const matches = this.maintenanceMatchesInternal({}, now)
      .filter((match) => statuses.has(match.status))
      .filter((match) => match.ageSeconds >= olderThanSeconds)
      .filter(
        (match) =>
          normalized.includeProtected === true || !match.retentionProtected,
      )
      .reverse()
      .slice(0, normalized.limit ?? 500);
    const statusCounts: Partial<Record<MatchStatus, number>> = {};
    for (const match of matches)
      statusCounts[match.status] = (statusCounts[match.status] ?? 0) + 1;
    const updatedAtValues = matches.map((match) => match.updatedAt).sort();
    const warnings: string[] = [];
    if (normalized.statuses.includes("active"))
      warnings.push(
        "Aktive Matches werden nur anhand ihres Alters ausgewählt. Laufende Partien können davon betroffen sein.",
      );
    if (normalized.statuses.includes("finished"))
      warnings.push(
        "Finished-Matches sind Replay-/Analyseartefakte und sollten nur bewusst ausgewählt werden.",
      );
    if (normalized.includeProtected === true)
      warnings.push(
        "Geschützte Matches sind in dieser Vorschau ausdrücklich eingeschlossen.",
      );
    if (matches.length === 0)
      warnings.push("Keine Matches erfüllen die aktuellen Löschfilter.");
    return {
      backendOpsVersion: "Backend 0.5",
      generatedAt: now.toISOString(),
      previewId: cleanupPreviewId(normalized, matches),
      filters: normalized,
      matchCount: matches.length,
      statusCounts,
      approximateBytes: matches.reduce(
        (sum, match) => sum + match.sizes.approximateTotalBytes,
        0,
      ),
      ...(updatedAtValues[0] ? { oldestUpdatedAt: updatedAtValues[0] } : {}),
      ...(updatedAtValues.at(-1)
        ? { newestUpdatedAt: updatedAtValues.at(-1)! }
        : {}),
      matches,
      warnings,
    };
  }

  private deleteWholeMatches(matchIds: string[]): number {
    if (matchIds.length === 0) return 0;
    let deleted = 0;
    this.transaction(() => {
      const statement = this.db.prepare(
        "DELETE FROM matches WHERE match_id = ?",
      );
      for (const matchId of matchIds) {
        const row = this.db
          .prepare(
            `SELECT m.status, m.state_version AS version, p.revision
                  FROM matches m LEFT JOIN performance_origins p USING(match_id) WHERE match_id=?`,
          )
          .get(matchId);
        if (
          row?.revision &&
          (Number(row.version) > 0 ||
            row.status === "finished" ||
            row.status === "forfeited")
        ) {
          this.tryMeasureMatch(
            matchId,
            row.status === "active" ? "maintenance_cleanup" : undefined,
          );
        }
        const result = statement.run(matchId) as { changes?: number | bigint };
        deleted += Number(result.changes ?? 0);
      }
      this.integrityCheck();
    });
    for (const matchId of matchIds) this.engineJournalCache.delete(matchId);
    return deleted;
  }

  private integrityCheck(): "ok" {
    const integrity = this.db.prepare("PRAGMA integrity_check").get() as {
      integrity_check?: string;
    };
    if (integrity.integrity_check !== "ok")
      throw new StorageError(
        "storage_corrupt",
        "Storage-Integritätsprüfung ist fehlgeschlagen.",
      );
    return "ok";
  }

  private databaseSizeBytes(): number {
    return existsSync(this.dbPath) ? statSync(this.dbPath).size : 0;
  }

  private pragmaNumber(
    name: "page_size" | "page_count" | "freelist_count",
  ): number {
    const row = this.db.prepare(`PRAGMA ${name}`).get() as Record<
      string,
      number | bigint | undefined
    >;
    return Number(row[name] ?? 0);
  }

  private transaction<T>(work: () => T): T {
    return runSqliteTransaction(this.db, work);
  }
}

function hasLiveAiJournal(record: StoredMatch): boolean {
  return Boolean(record.gameState) &&
    record.match.status === "active" &&
    record.match.mode !== "human_vs_human";
}

function isTerminalMaintenanceStatus(status: MatchStatus): boolean {
  return (
    status === "finished" ||
    status === "forfeited" ||
    status === "abandoned" ||
    status === "cancelled"
  );
}

const AUTOMATIC_CLEANUP_STATUSES: MatchStatus[] = [
  "cancelled",
  "abandoned",
  "forfeited",
  "finished",
];
const MANUAL_CLEANUP_STATUSES: MatchStatus[] = [
  "active",
  ...AUTOMATIC_CLEANUP_STATUSES,
];

function compactBeliefTimeline(
  decisions: readonly AiDecisionTraceRecord[],
): Array<Record<string, unknown>> {
  const previousBySide = new Map<
    "runner" | "corp",
    { summary: Record<string, number>; signature?: string }
  >();
  return decisions.map((decision) => {
    const historicalAudit = recordValue(decision.traceJson.historicalAudit);
    const capture = recordValue(historicalAudit?.beliefState);
    if (
      capture?.schemaVersion !== "netgrid-ai-belief-capture-v1" ||
      capture.provenance !== "persisted"
    ) {
      return {
        decisionIndex: decision.decisionIndex,
        side: decision.side,
        stateVersion: decision.stateVersion,
        provenance: "unavailable",
        reason: "historical_belief_capture_not_persisted",
      };
    }
    const hq = recordValue(capture.hqHandMemory);
    const ledger = recordValue(hq?.ledger);
    const rnd = recordValue(capture.rndTopFreshness);
    const hqHandCount = nonNegativeNumber(hq?.handCount);
    const hqKnownCount = nonNegativeNumber(hq?.knownCount);
    const hqCandidateKnownCount = Array.isArray(ledger?.candidateGroups)
      ? ledger.candidateGroups.reduce((sum, value) => {
          const group = recordValue(value);
          return (
            sum +
            Math.max(
              0,
              nonNegativeNumber(group?.candidateCount) -
                nonNegativeNumber(group?.departureCount),
            )
          );
        }, 0)
      : 0;
    const hqUnknownRestCount = nonNegativeNumber(ledger?.unknownRestCount);
    const hqConstrainedKnownCount = Math.min(
      hqHandCount,
      hqKnownCount + hqCandidateKnownCount,
    );
    const hqUnknownCount = Math.max(0, hqHandCount - hqConstrainedKnownCount);
    const summary: Record<string, number> = {
      hqHandCount,
      hqKnownCount,
      hqCandidateKnownCount,
      hqUnknownCount,
      hqKnownFraction:
        hqHandCount > 0
          ? Math.round((hqConstrainedKnownCount / hqHandCount) * 1000) / 1000
          : 0,
      hqUnknownRestCount,
      hqCandidateGroupCount: Array.isArray(ledger?.candidateGroups)
        ? ledger.candidateGroups.length
        : 0,
      knownPositionCount: Array.isArray(capture.knownPositionMemory)
        ? capture.knownPositionMemory.length
        : 0,
      hiddenRemoteCandidateCount: Array.isArray(
        capture.hiddenRemoteCandidateMemory,
      )
        ? capture.hiddenRemoteCandidateMemory.length
        : 0,
    };
    const signature =
      typeof capture.invariantSignature === "string"
        ? capture.invariantSignature
        : undefined;
    const previous = previousBySide.get(decision.side);
    previousBySide.set(decision.side, {
      summary,
      ...(signature ? { signature } : {}),
    });
    const delta = previous
      ? Object.fromEntries(
          Object.entries(summary)
            .map(
              ([key, value]) =>
                [key, value - (previous.summary[key] ?? 0)] as const,
            )
            .filter(([, value]) => value !== 0),
        )
      : {};
    return {
      decisionIndex: decision.decisionIndex,
      side: decision.side,
      stateVersion: decision.stateVersion,
      schemaVersion: capture.schemaVersion,
      runtimeVersion: capture.runtimeVersion,
      invariantSignature: signature,
      lastEventIndex: capture.lastEventIndex,
      provenance: "persisted",
      hqKnowledge: {
        handCount: hqHandCount,
        safeKnownCount: hqKnownCount,
        candidateKnownCount: hqCandidateKnownCount,
        unknownRestCount: hqUnknownRestCount,
        unknownCount: hqUnknownCount,
        knownFraction:
          hqHandCount > 0
            ? Math.round((hqConstrainedKnownCount / hqHandCount) * 1000) / 1000
            : 0,
        allCardsKnown: hq?.allCardsKnown === true,
        invalidationReasons: Array.isArray(hq?.invalidationReasons)
          ? hq.invalidationReasons.filter(
              (value): value is string => typeof value === "string",
            )
          : [],
      },
      summary: {
        ...summary,
        rndTopFreshness:
          typeof rnd?.freshness === "string" ? rnd.freshness : "unavailable",
      },
      delta: {
        signatureChanged:
          previous === undefined || previous.signature !== signature,
        counts: delta,
      },
    };
  });
}

function matchAnalysisTraceDetail(
  traceJson: Record<string, unknown>,
  includeBeliefState: boolean,
): Record<string, unknown> {
  const detail = structuredClone(traceJson);
  const historicalAudit = recordValue(detail.historicalAudit);
  if (historicalAudit) {
    if (!includeBeliefState) delete historicalAudit.beliefState;
    delete historicalAudit.checkpointCapture;
  }
  return detail;
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function nonNegativeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

function normalizeMatchAnalysisFilters(
  filters: StorageMaintenanceMatchAnalysisFilters,
): StorageMaintenanceMatchAnalysisFilters & {
  eventLimit: number;
  includeEvents: boolean;
  includeDecisionTraces: boolean;
  includeBeliefState: boolean;
  includeOwnDeckSnapshot: boolean;
} {
  const normalizeOptionalInteger = (
    value: number | undefined,
  ): number | undefined =>
    Number.isFinite(value) && value !== undefined
      ? Math.max(0, Math.floor(value))
      : undefined;
  const turn = normalizeOptionalInteger(filters.turn);
  const fromDecision = normalizeOptionalInteger(filters.fromDecision);
  const toDecision = normalizeOptionalInteger(filters.toDecision);
  const afterEventIndex = normalizeOptionalInteger(filters.afterEventIndex);
  const requestedEventLimit = normalizeOptionalInteger(filters.eventLimit);
  const eventLimit = Math.max(
    1,
    Math.min(
      MATCH_ANALYSIS_EVENT_LIMIT,
      requestedEventLimit ?? MATCH_ANALYSIS_EVENT_LIMIT,
    ),
  );
  return {
    ...(filters.side === "runner" || filters.side === "corp"
      ? { side: filters.side }
      : {}),
    ...(turn === undefined ? {} : { turn }),
    ...(fromDecision === undefined ? {} : { fromDecision }),
    ...(toDecision === undefined
      ? {}
      : { toDecision: Math.max(toDecision, fromDecision ?? 0) }),
    ...(afterEventIndex === undefined ? {} : { afterEventIndex }),
    eventLimit,
    includeEvents: filters.includeEvents !== false,
    includeDecisionTraces: filters.includeDecisionTraces !== false,
    includeBeliefState: filters.includeBeliefState === true,
    includeOwnDeckSnapshot: filters.includeOwnDeckSnapshot === true,
  };
}

function loadPrivateDeckSnapshots(record: StoredMatch, json: string): void {
  const decoded = JSON.parse(json);
  if (record.privateSealedSolo) {
    if (!isDeepStrictEqual(decoded?.sealedSolo,record.privateSealedSolo))
      throw new StorageError("stored_match_invalid","Sealed deck binding invalid.");
    return;
  }
  if (decoded?.sealedSolo)
    throw new StorageError("stored_match_invalid","Sealed deck binding invalid.");
  record.privateDeckSnapshots = decoded;
}

function projectOwnDeckSnapshotFromStoredJson(params: {
  recordJson: string;
  privateDeckSnapshotsJson?: string | null;
  side?: "runner" | "corp";
  state?: GameState;
  includeZoneBalance?: boolean;
}): StorageMaintenanceOwnDeckSnapshot {
  const persisted = JSON.parse(params.recordJson) as Pick<StoredMatch, "match" | "privateSealedSolo">;
  const privateDeckSnapshots = params.privateDeckSnapshotsJson && !persisted.privateSealedSolo
    ? (JSON.parse(
        params.privateDeckSnapshotsJson,
      ) as StoredMatch["privateDeckSnapshots"])
    : undefined;
  return projectMaintenanceOwnDeckSnapshot({
    match: persisted.match,
    ...(persisted.privateSealedSolo ? {privateSealedSolo:persisted.privateSealedSolo} : {}),
    ...(privateDeckSnapshots ? { privateDeckSnapshots } : {}),
    ...(params.side ? { side: params.side } : {}),
    ...(params.state ? { state: params.state } : {}),
    includeZoneBalance: params.includeZoneBalance === true,
  });
}

function checkpointReplayContextFromStoredJson(params: {
  matchId: string;
  recordJson: string;
  privateDeckSnapshotsJson?: string | null;
  side: "runner" | "corp";
  state: GameState;
}):
  | NonNullable<
      StorageMaintenanceDecisionAnalysisSource["checkpointReplayContext"]
    >
  | undefined {
  const persisted = JSON.parse(params.recordJson) as Pick<StoredMatch, "match" | "privateSealedSolo">;
  const privateDeckSnapshots = params.privateDeckSnapshotsJson && !persisted.privateSealedSolo
    ? (JSON.parse(
        params.privateDeckSnapshotsJson,
      ) as StoredMatch["privateDeckSnapshots"])
    : undefined;
  const projected = projectMaintenanceOwnDeckSnapshot({
    match: persisted.match,
    ...(persisted.privateSealedSolo ? {privateSealedSolo:persisted.privateSealedSolo} : {}),
    ...(privateDeckSnapshots ? { privateDeckSnapshots } : {}),
    side: params.side,
    state: params.state,
    includeZoneBalance: true,
  });
  if (projected.provenance !== "persisted") return undefined;
  const assignment = persisted.match.deckSetup.assignment;
  if (!assignment) return undefined;
  const player =
    params.side === "runner" ? assignment.runnerPlayer : assignment.corpPlayer;
  const ownDeckSnapshot = assignedDeckSnapshot({...persisted, ...(privateDeckSnapshots ? {privateDeckSnapshots} : {})},params.side);
  if (
    !ownDeckSnapshot ||
    ownDeckSnapshot.deckSnapshotId !== projected.deckSnapshotId ||
    ownDeckSnapshot.deckHash !== projected.deckHash
  )
    return undefined;
  const controller = persisted.match.aiControllers?.[params.side];
  const difficulty = controller?.difficulty ?? "normal";
  return {
    state: params.state,
    ownDeckSnapshot,
    difficulty,
    profileId:
      controller?.profileId ?? `${params.side}-server-ai-v0.9-${difficulty}`,
    decisionId: `${params.matchId}:${params.state.stateVersion}:${params.side}`,
    actionNumber: params.state.stateVersion,
  };
}

function analysisScope(
  filters: StorageMaintenanceMatchAnalysisFilters,
): StorageMaintenanceMatchAnalysisBundle["scope"] {
  return {
    ...(filters.side ? { side: filters.side } : {}),
    ...(filters.turn === undefined ? {} : { turn: filters.turn }),
    ...(filters.fromDecision === undefined
      ? {}
      : { fromDecision: filters.fromDecision }),
    ...(filters.toDecision === undefined
      ? {}
      : { toDecision: filters.toDecision }),
    ...(filters.afterEventIndex === undefined
      ? {}
      : { afterEventIndex: filters.afterEventIndex }),
    ...(filters.eventLimit === undefined
      ? {}
      : { eventLimit: filters.eventLimit }),
  };
}

function analysisMatchStatusIsTerminal(status: MatchStatus): boolean {
  return (
    status === "cancelled" ||
    status === "abandoned" ||
    status === "forfeited" ||
    status === "finished"
  );
}

function normalizeCleanupFilters(
  filters: StorageMaintenanceCleanupFilters,
): StorageMaintenanceCleanupFilters {
  const statuses: MatchStatus[] = [];
  for (const status of filters.statuses ?? []) {
    if (MANUAL_CLEANUP_STATUSES.includes(status) && !statuses.includes(status))
      statuses.push(status);
  }
  const olderThanMinutes = Number.isFinite(filters.olderThanMinutes)
    ? Math.max(1, Math.floor(filters.olderThanMinutes))
    : 60;
  const limit = Number.isFinite(filters.limit)
    ? Math.max(1, Math.min(500, Math.floor(filters.limit ?? 500)))
    : 500;
  return {
    statuses,
    olderThanMinutes,
    limit,
    includeProtected: filters.includeProtected === true,
  };
}

function defaultCleanupPolicy(
  lastRun?: StorageMaintenanceCleanupPolicyLastRun,
): StorageMaintenanceCleanupPolicy {
  return {
    backendOpsVersion: "Backend 0.5",
    intervalMinutes: 60,
    enabled: false,
    statuses: AUTOMATIC_CLEANUP_STATUSES,
    olderThanDays: 3,
    limit: 500,
    includeProtected: false,
    vacuumAfter: false,
    createBackup: false,
    ...(lastRun ? { lastRun } : {}),
  };
}

function normalizeCleanupPolicy(
  input: Partial<StorageMaintenanceCleanupPolicyInput>,
  updatedAt?: string,
  lastRun?: StorageMaintenanceCleanupPolicyLastRun,
): StorageMaintenanceCleanupPolicy {
  const statuses: MatchStatus[] = [];
  for (const status of input.statuses ?? AUTOMATIC_CLEANUP_STATUSES) {
    if (
      AUTOMATIC_CLEANUP_STATUSES.includes(status) &&
      !statuses.includes(status)
    )
      statuses.push(status);
  }
  return {
    backendOpsVersion: "Backend 0.5",
    intervalMinutes: 60,
    enabled: input.enabled === true,
    statuses: statuses.length > 0 ? statuses : AUTOMATIC_CLEANUP_STATUSES,
    olderThanDays: Number.isFinite(input.olderThanDays)
      ? Math.max(1, Math.min(3650, Math.floor(input.olderThanDays ?? 3)))
      : 3,
    limit: Number.isFinite(input.limit)
      ? Math.max(1, Math.min(500, Math.floor(input.limit ?? 500)))
      : 500,
    includeProtected: input.includeProtected === true,
    vacuumAfter: input.vacuumAfter === true,
    createBackup: input.createBackup === true,
    ...(updatedAt ? { updatedAt } : {}),
    ...(lastRun ? { lastRun } : {}),
  };
}

function cleanupPolicyLastRunFromMeta(
  raw: string | undefined,
): StorageMaintenanceCleanupPolicyLastRun | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(
      raw,
    ) as Partial<StorageMaintenanceCleanupPolicyLastRun>;
    if (
      typeof parsed.startedAt !== "string" ||
      typeof parsed.finishedAt !== "string"
    )
      return undefined;
    return {
      startedAt: parsed.startedAt,
      finishedAt: parsed.finishedAt,
      matchedCount: finiteNonNegative(parsed.matchedCount),
      deletedCount: finiteNonNegative(parsed.deletedCount),
      approximateBytes: finiteNonNegative(parsed.approximateBytes),
      backupCreated: parsed.backupCreated === true,
      ...(parsed.backupId ? { backupId: String(parsed.backupId) } : {}),
      ...(parsed.skippedReason === "disabled" ||
      parsed.skippedReason === "no_matches"
        ? { skippedReason: parsed.skippedReason }
        : {}),
      ...(parsed.errorCode ? { errorCode: String(parsed.errorCode) } : {}),
    };
  } catch {
    return undefined;
  }
}

function finiteNonNegative(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

function retentionProtectionFromRecordJson(recordJson: string): {
  protected: boolean;
  protectedAt?: string;
} {
  try {
    const record = JSON.parse(recordJson) as {
      match?: {
        retentionProtection?: { protected?: unknown; protectedAt?: unknown };
      };
    };
    const protection = record.match?.retentionProtection;
    if (protection?.protected !== true) return { protected: false };
    return {
      protected: true,
      ...(typeof protection.protectedAt === "string"
        ? { protectedAt: protection.protectedAt }
        : {}),
    };
  } catch {
    throw new StorageError(
      "storage_corrupt",
      "Aufbewahrungsschutz des Spiels ist nicht lesbar.",
    );
  }
}

function cleanupPreviewId(
  filters: StorageMaintenanceCleanupFilters,
  matches: StorageMaintenanceMatchEntry[],
): string {
  const selectedMatches = matches
    .map((match) => ({
      matchId: match.matchId,
      status: match.status,
      updatedAt: match.updatedAt,
      retentionProtected: match.retentionProtected,
      approximateBytes: match.sizes.approximateTotalBytes,
    }))
    .sort((a, b) => a.matchId.localeCompare(b.matchId));
  return createHash("sha256")
    .update(JSON.stringify({ filters, matches: selectedMatches }))
    .digest("hex")
    .slice(0, 16);
}

function dedupeStateSnapshots(record: StoredMatch): void {
  const seen = new Set<StateSnapshotId>();
  const unique: typeof record.stateSnapshots = [];
  for (const snapshot of record.stateSnapshots) {
    if (seen.has(snapshot.snapshotId)) continue;
    seen.add(snapshot.snapshotId);
    unique.push(snapshot);
  }
  if (unique.length !== record.stateSnapshots.length)
    record.stateSnapshots = unique;
}

export function createSqliteStorageBackup(input: {
  dbPath?: string;
  database?: DatabaseSync;
  backupDir: string;
  schemaVersion: number;
  matchCount?: number;
  reason: BackupManifest["reason"];
  source: BackupManifest["source"];
}): { backupDir: string; manifest: BackupManifest } {
  mkdirSync(input.backupDir, { recursive: true });
  const backupId = `netgrid-storage-${timestampId()}-${randomBytes(3).toString("hex")}`;
  const targetDir = join(input.backupDir, backupId);
  mkdirSync(targetDir, { recursive: true });

  const files: BackupManifest["files"] = [];
  if (input.dbPath && existsSync(input.dbPath)) {
    const targetName = "netgrid.sqlite";
    const targetPath = join(targetDir, targetName);
    let database = input.database;
    const ownsDatabase = !database;
    try {
      database ??= new DatabaseSync(resolve(input.dbPath));
      database.prepare("VACUUM INTO ?").run(targetPath);
    } finally {
      if (ownsDatabase) database?.close();
    }
    assertSqliteBackupUsable(targetPath);
    files.push(fileManifestEntry(targetDir, targetName));
  }
  if (files.length === 0)
    throw new StorageError(
      "backup_invalid",
      "Backup konnte keine gültigen Storage-Dateien sichern.",
    );

  const manifest: BackupManifest = {
    manifestVersion: 1,
    backupId,
    createdAt: new Date().toISOString(),
    release: "V1.0.8",
    storageKind: "sqlite",
    schemaVersion: input.schemaVersion,
    source: input.source,
    files,
    ...(typeof input.matchCount === "number"
      ? { matchCount: input.matchCount }
      : {}),
    ...(input.reason ? { reason: input.reason } : {}),
  };
  writeFileSync(
    join(targetDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return { backupDir: targetDir, manifest };
}

export function restoreSqliteStorageBackup(input: {
  backupDir: string;
  targetPath: string;
  backupRootDir: string;
}): { preRestoreSnapshotDir?: string; restoredPath: string } {
  const manifestPath = join(input.backupDir, "manifest.json");
  if (!existsSync(manifestPath))
    throw new StorageError(
      "backup_invalid",
      "Backup-Manifest fehlt oder ist unvollständig.",
    );
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as BackupManifest;
  if (manifest.manifestVersion !== 1 || manifest.storageKind !== "sqlite")
    throw new StorageError(
      "backup_invalid",
      "Backup-Manifest ist nicht gültig.",
    );
  if (manifest.schemaVersion !== SQLITE_STORAGE_SCHEMA_VERSION)
    throw new StorageError(
      "backup_schema_unsupported",
      "Backup nutzt nicht das aktuelle Storage-Schema.",
    );
  for (const file of manifest.files) {
    const fullPath = join(input.backupDir, file.name);
    if (!existsSync(fullPath))
      throw new StorageError("backup_invalid", "Backup ist unvollständig.");
    if (sha256File(fullPath) !== file.sha256)
      throw new StorageError(
        "backup_checksum_mismatch",
        "Backup-Prüfsumme stimmt nicht.",
      );
  }
  const sqliteFile = manifest.files.find((file) =>
    file.name.endsWith(".sqlite"),
  );
  if (!sqliteFile)
    throw new StorageError(
      "backup_invalid",
      "Backup enthält keine SQLite-Datei.",
    );
  assertSqliteBackupUsable(join(input.backupDir, sqliteFile.name));

  // Restore is an offline operation. Preserve the old files without opening
  // the failed database: requiring a successful VACUUM would make a verified
  // backup unusable precisely when the target database is corrupt.
  const preserved = preserveStoppedSqliteTarget(
    input.targetPath,
    input.backupRootDir,
  );
  mkdirSync(dirname(input.targetPath), { recursive: true });
  const stagedPath = `${input.targetPath}.restore-${randomBytes(12).toString("hex")}`;
  copyFileSync(join(input.backupDir, sqliteFile.name), stagedPath);
  if (sha256File(stagedPath) !== sqliteFile.sha256)
    throw new StorageError(
      "backup_checksum_mismatch",
      "Die vorbereitete Wiederherstellung stimmt nicht mit dem Backup überein.",
    );
  assertSqliteBackupUsable(stagedPath);
  preserved.discardPreservedSidecars();
  renameSync(stagedPath, input.targetPath);
  return {
    ...(preserved.snapshotDirectory
      ? { preRestoreSnapshotDir: preserved.snapshotDirectory }
      : {}),
    restoredPath: input.targetPath,
  };
}

export function inspectSqliteStorage(dbPath: string): StorageHealth {
  const db = new DatabaseSync(resolve(dbPath), { open: true, readOnly: true });
  try {
    const integrity = db.prepare("PRAGMA integrity_check").get() as {
      integrity_check?: string;
    };
    if (integrity.integrity_check !== "ok")
      throw new StorageError(
        "storage_corrupt",
        "Storage-Integritätsprüfung ist fehlgeschlagen.",
      );
    const meta = (key: string): string | undefined =>
      (
        db.prepare("SELECT value FROM storage_meta WHERE key = ?").get(key) as
          | { value?: string }
          | undefined
      )?.value;
    const count = (
      db.prepare("SELECT COUNT(*) AS count FROM matches").get() as {
        count: number;
      }
    ).count;
    const storageFormat = meta("storage_format");
    return {
      ok: true,
      kind: "sqlite",
      schemaVersion: Number(meta("schema_version") ?? 0),
      matchCount: Number(count),
      database: basename(dbPath),
      ...(storageFormat ? { storageFormat } : {}),
      ...(meta("last_migration_at")
        ? { lastMigrationAt: meta("last_migration_at")! }
        : {}),
    };
  } finally {
    db.close();
  }
}

// Installer use only after excluding all runtime writers with the installation
// lease. Do not construct SqliteMatchStorage here: its initialization may write.
export function inspectSqliteUpdateReadiness(dbPath: string): {
  ok: true;
  updateAllowed: boolean;
  activeMatchCount: number;
} {
  if (!statSync(dbPath, { throwIfNoEntry: false }))
    return { ok: true, updateAllowed: true, activeMatchCount: 0 };
  const db = new DatabaseSync(resolve(dbPath), { open: true, readOnly: true });
  try {
    const integrity = db.prepare("PRAGMA quick_check").all();
    if (integrity.length !== 1 || integrity[0]?.quick_check !== "ok")
      throw new StorageError(
        "storage_corrupt",
        "Updateprüfung: SQLite ist beschädigt.",
      );
    const meta = (key: string) =>
      db.prepare("SELECT value FROM storage_meta WHERE key = ?").get(key)
        ?.value;
    if (
      meta("storage_format") !== SQLITE_STORAGE_FORMAT ||
      Number(meta("schema_version")) !== SQLITE_STORAGE_SCHEMA_VERSION
    )
      throw new StorageError(
        "stored_match_invalid",
        "Updateprüfung: unbekanntes Speicherformat.",
      );
    let activeMatchCount = 0;
    for (const row of db
      .prepare("SELECT status, COUNT(*) AS count FROM matches GROUP BY status")
      .all()) {
      if (
        !isMatchStatus(row.status) ||
        typeof row.count !== "number" ||
        !Number.isSafeInteger(row.count) ||
        row.count < 0
      )
        throw new StorageError(
          "stored_match_invalid",
          "Updateprüfung: ungültiger Spielstatus.",
        );
      if (!isTerminalMaintenanceStatus(row.status))
        activeMatchCount += row.count;
    }
    // Saved, publicly hidden states retain their complete recovery inventory,
    // but no live action can run until a new explicit handoff. Pending handoff
    // and active holds remain update-blocking.
    const storedCount = (db.prepare(`SELECT count(*) AS count FROM matches WHERE status='active' AND coalesce(json_extract(record_json,'$.match.matchInterruption.storage'),'')='saved' AND coalesce(json_extract(record_json,'$.match.matchInterruption.hiddenPublished'),0)=1 AND json_extract(record_json,'$.match.matchResumePending') IS NULL`).get() as {count:number}).count;
    activeMatchCount -= storedCount;
    if (!Number.isSafeInteger(activeMatchCount) || activeMatchCount<0)
      throw new StorageError(
        "stored_match_invalid",
        "Updateprüfung: ungültige Spielanzahl.",
      );
    return {
      ok: true,
      updateAllowed: activeMatchCount === 0,
      activeMatchCount,
    };
  } finally {
    db.close();
  }
}

export function validateStoredMatch(
  value: unknown,
): asserts value is StoredMatch {
  if (!value || typeof value !== "object")
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  const record = value as Partial<StoredMatch>;
  const match = record.match as Partial<StoredMatch["match"]> | undefined;
  if (!match || typeof match.matchId !== "string" || match.matchId.length === 0)
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  if (
    typeof match.matchVersion !== "number" ||
    !Number.isFinite(match.matchVersion) ||
    match.matchVersion < 1
  )
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  if (!isMatchStatus(match.status) || !isMatchMode(match.mode))
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  if (typeof match.isPublic !== "boolean")
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  validateStoredMatchCardPool(match.matchId, match.settings?.cardPool);
  if ((match.humanAiConnectionEstablished !== undefined && match.humanAiConnectionEstablished !== true) ||
      (match.humanAiRegularActionStarted !== undefined && typeof match.humanAiRegularActionStarted !== "boolean") ||
      (match.humanAiOfflineSince !== undefined &&
        (typeof match.humanAiOfflineSince !== "string" || !Number.isFinite(Date.parse(match.humanAiOfflineSince)))) ||
      ([match.humanAiHideAt, match.humanAiExpireAt].some(value => value !== undefined &&
        (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || !match.humanAiOfflineSince))) ||
      (match.humanAiHideAt !== undefined && match.humanAiExpireAt !== undefined &&
        Date.parse(match.humanAiHideAt) >= Date.parse(match.humanAiExpireAt)) ||
      (match.humanAiInterrupted !== undefined && (match.humanAiInterrupted !== true || !match.humanAiOfflineSince)))
    throw new StorageError("stored_match_invalid", "Ungültiger gespeicherter Unterbrechungszustand.");
  if(match.lastStorageResumeAt!==undefined&&(typeof match.lastStorageResumeAt!=="string"||!Number.isFinite(Date.parse(match.lastStorageResumeAt))))
    throw new StorageError("stored_match_invalid","Ungültiger gespeicherter Wiederaufnahmezeitpunkt.");
  const interruption = match.matchInterruption;
  if (interruption && (
    !["offline","agreed_pause","inactivity"].includes(interruption.reason) ||
    !["active_hold","saved"].includes(interruption.storage) ||
    interruption.clockFrozen !== (interruption.reason === "agreed_pause") ||
    ![interruption.startedAt,interruption.hiddenAt,interruption.resumeDeadline].every(value=>typeof value==="string"&&Number.isFinite(Date.parse(value))) ||
    Date.parse(interruption.startedAt)>Date.parse(interruption.hiddenAt) || Date.parse(interruption.hiddenAt)>=Date.parse(interruption.resumeDeadline) ||
    [interruption.regularResumeDeadline,interruption.fullStorageDeadline,interruption.storageRetryAt].some(value=>value!==undefined&&!Number.isFinite(Date.parse(value))) ||
    Object.entries(interruption.missingSince??{}).some(([side,at])=>!["corp","runner"].includes(side)||!Number.isFinite(Date.parse(at!)))
  )) throw new StorageError("stored_match_invalid", "Ungültige allgemeine Unterbrechung.");
  const pending = match.matchResumePending;
  if (pending && (!interruption || !Number.isFinite(Date.parse(pending.deadline)) || Date.parse(pending.deadline)>Date.parse(interruption.resumeDeadline) || !pending.expectedSides.length || new Set(pending.expectedSides).size!==pending.expectedSides.length || pending.expectedSides.some(side=>side!=="corp"&&side!=="runner")))
    throw new StorageError("stored_match_invalid", "Ungültige Wiederaufnahme.");
  if (record.resultSnapshot) {
    const resultSnapshot = record.resultSnapshot;
    if (
      resultSnapshot.schemaVersion !== "netgrid-match-result-v1" ||
      resultSnapshot.matchId !== match.matchId ||
      resultSnapshot.matchStatus !== match.status ||
      (match.status !== "finished" && match.status !== "forfeited")
    )
      throw new StorageError(
        "stored_match_invalid",
        "Gespeichertes Match-Ergebnis ist strukturell ungültig.",
      );
  }
  if (
    !Array.isArray(record.sessions) ||
    !Array.isArray(record.tokens) ||
    !Array.isArray(record.eventLog) ||
    !Array.isArray(record.actionReceipts) ||
    !Array.isArray(record.undoSnapshots) ||
    !Array.isArray(record.stateSnapshots)
  ) {
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  }
  for (const session of record.sessions) {
    if (
      session.matchId !== match.matchId ||
      !isSha256Hash(session.sessionTokenHash) ||
      !isSha256Hash(session.reconnectTokenHash)
    )
      throw new StorageError(
        "stored_match_invalid",
        "Match-Record ist strukturell ungültig.",
      );
  }
  for (const token of record.tokens) {
    if (token.matchId !== match.matchId || !isSha256Hash(token.tokenHash))
      throw new StorageError(
        "stored_match_invalid",
        "Match-Record ist strukturell ungültig.",
      );
  }
  for (const event of record.eventLog) {
    if (
      event.matchId !== match.matchId ||
      "privatePayload" in (event as Record<string, unknown>)
    )
      throw new StorageError(
        "stored_match_invalid",
        "Match-Record ist strukturell ungültig.",
      );
  }
  if (record.gameState && record.gameState.matchId !== match.matchId)
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  const privateDeckSnapshots = record.privateDeckSnapshots as
    | {
        participants?: Partial<
          Record<
            "player_a" | "player_b",
            Partial<Record<"runner" | "corp", unknown>>
          >
        >;
      }
    | undefined;
  if (
    privateDeckSnapshots &&
    (!privateDeckSnapshots.participants?.player_a?.runner ||
      !privateDeckSnapshots.participants.player_a.corp ||
      !privateDeckSnapshots.participants.player_b?.runner ||
      !privateDeckSnapshots.participants.player_b.corp)
  ) {
    throw new StorageError(
      "stored_match_invalid",
      "Match-Record ist strukturell ungültig.",
    );
  }
  if (record.privateSealedSolo) {
    const {initialSide,matchId:sealedMatchId,sessionId,runner,corp} = record.privateSealedSolo;
    const decks = match.deckSetup;
    if (record.privateDeckSnapshots || record.startLobby ||
        (match.series ? (match.settings?.matchFormat !== match.series.mode ||
            (match.series.mode !== "two_game_side_swap" && match.series.mode !== "fixed_pairing_repeat") ||
            match.series.runnerPlayer !== (initialSide === "runner" ? "player_a" : "player_b") ||
            match.series.corpPlayer !== (initialSide === "corp" ? "player_a" : "player_b")) :
          match.settings?.matchFormat !== "rules_match") ||
        match.isPublic ||
        sealedMatchId !== match.matchId || typeof sessionId !== "string" || !sessionId ||
        (initialSide !== "runner" && initialSide !== "corp") ||
        match.mode !== (record.privateSealedSolo.pvp ? "human_vs_human" : initialSide === "runner" ? "human_runner_vs_corp_ai" : "human_corp_vs_runner_ai") ||
        (record.privateSealedSolo.pvp && (record.sessions?.length !== 2 || match.participantIdentities?.player_a !== "account" || match.participantIdentities?.player_b !== "account")) ||
        decks?.participants ||
        decks?.assignment?.runnerPlayer !== (initialSide === "runner" ? "player_a" : "player_b") ||
        decks?.assignment?.corpPlayer !== (initialSide === "corp" ? "player_a" : "player_b") ||
        runner?.side !== "runner" || corp?.side !== "corp" ||
        runner.deckSnapshotId !== decks?.runnerSnapshotId ||
        corp.deckSnapshotId !== decks?.corpSnapshotId ||
        runner.deckHash !== decks?.runner?.deckHash || corp.deckHash !== decks?.corp?.deckHash)
      throw new StorageError("stored_match_invalid","Sealed deck binding invalid.");
  }
  rejectClearTokenKeys(record);
}

function validateStoredMatchCardPool(
  matchId: string,
  cardPool: unknown,
): void {
  if (cardPool !== undefined && !isApiMatchCardPool(cardPool)) {
    throw new StorageError(
      "stored_match_invalid",
      `match_card_pool_invalid:${matchId}:match.settings.cardPool`,
    );
  }
}

function assertSqliteBackupUsable(dbPath: string): void {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(dbPath, { open: true, readOnly: true });
    const integrity = db.prepare("PRAGMA integrity_check").get() as {
      integrity_check?: string;
    };
    if (integrity.integrity_check !== "ok")
      throw new StorageError(
        "storage_corrupt",
        "Storage-Integritätsprüfung ist fehlgeschlagen.",
      );
    const schemaVersion = db
      .prepare("SELECT value FROM storage_meta WHERE key = 'schema_version'")
      .get()?.value;
    const storageFormat = db
      .prepare("SELECT value FROM storage_meta WHERE key = 'storage_format'")
      .get()?.value;
    if (
      storageFormat !== SQLITE_STORAGE_FORMAT ||
      schemaVersion !== String(SQLITE_STORAGE_SCHEMA_VERSION)
    )
      throw new StorageError(
        "backup_schema_unsupported",
        "Backup nutzt nicht das aktuelle Storage-Schema.",
      );
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError(
      "backup_invalid",
      "Backup-SQLite-Datei ist nicht lesbar.",
    );
  } finally {
    db?.close();
  }
}

function rejectClearTokenKeys(value: unknown): void {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (
      /^(sessionToken|reconnectToken|joinToken|hostSessionToken|hostReconnectToken)$/.test(
        key,
      )
    ) {
      throw new StorageError(
        "stored_match_invalid",
        "Match-Record enthält unzulässige Token-Felder.",
      );
    }
    rejectClearTokenKeys(child);
  }
}

function isMatchStatus(value: unknown): value is MatchStatus {
  return (
    value === "pending" ||
    value === "waiting_for_runner" ||
    value === "waiting_for_corp" ||
    value === "waiting_for_joiner_decks" ||
    value === "ready_check" ||
    value === "countdown" ||
    value === "active" ||
    value === "cancelled" ||
    value === "abandoned" ||
    value === "forfeited" ||
    value === "finished"
  );
}

function isMatchMode(value: unknown): value is MatchMode {
  return (
    value === "human_vs_human" ||
    value === "human_runner_vs_corp_ai" ||
    value === "human_corp_vs_runner_ai" ||
    value === "ai_vs_ai"
  );
}

function isSha256Hash(value: unknown): boolean {
  return typeof value === "string" && /^sha256:[a-f0-9]{64}$/.test(value);
}

function fileManifestEntry(
  dir: string,
  name: string,
): BackupManifest["files"][number] {
  const fullPath = join(dir, name);
  return {
    name,
    sizeBytes: statSync(fullPath).size,
    sha256: sha256File(fullPath),
  };
}

function sha256File(path: string): string {
  const hash = createHash("sha256");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  const file = openSync(path, "r");
  try {
    let bytesRead = 0;
    do {
      bytesRead = readSync(file, buffer, 0, buffer.length, null);
      if (bytesRead > 0) hash.update(buffer.subarray(0, bytesRead));
    } while (bytesRead > 0);
  } finally {
    closeSync(file);
  }
  return hash.digest("hex");
}

function timestampId(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
}

function toJson(value: unknown): string | null {
  return value === undefined ? null : JSON.stringify(value);
}

type PublicEvent = StoredMatch["eventLog"][number]["publicPayload"];
type PublicEventRowFields = Pick<
  PublicEvent,
  "eventId" | "stateVersionBefore" | "stateVersionAfter"
>;
type StoredPublicEventPayload = Omit<PublicEvent, keyof PublicEventRowFields>;
type StoredEngineEventRow = { eventId: MatchEventId; eventJson: string };

function publicEventForStorage(event: PublicEvent): StoredPublicEventPayload {
  const {
    eventId: _eventId,
    stateVersionBefore: _stateVersionBefore,
    stateVersionAfter: _stateVersionAfter,
    publicPayload: { aiDecisionDebug: _aiDecisionDebug, ...publicPayload },
    ...rest
  } = event;
  return { ...rest, publicPayload };
}

export function decodeStoredPublicEvent(
  row: PublicEventRowFields & { publicPayloadJson: string },
): PublicEvent {
  return {
    ...(JSON.parse(row.publicPayloadJson) as StoredPublicEventPayload),
    eventId: row.eventId,
    stateVersionBefore: row.stateVersionBefore,
    stateVersionAfter: row.stateVersionAfter,
  };
}

function engineEventForStorage(event: GameEvent): Omit<GameEvent, "eventId"> {
  const { eventId: _eventId, ...payload } = event;
  return payload;
}

export function decodeStoredEngineEvent(row: StoredEngineEventRow): GameEvent {
  return {
    ...(JSON.parse(row.eventJson) as Omit<GameEvent, "eventId">),
    eventId: row.eventId,
  };
}

function freezeStoredEngineEvent(value: unknown): void {
  if (value === null || typeof value !== "object") return;
  for (const child of Object.values(value)) freezeStoredEngineEvent(child);
  Object.freeze(value);
}

type StoredRandomDraw = [counter: number, purpose: RandomPurpose, value: number];

const CARD_INSTANCE_ROW_FIELDS = [
  "instanceId",
  "definitionId",
  "owner",
  "controller",
  "zone",
  "faceup",
  "rezzed",
  "advancementCounters",
  "strengthModifier",
] as const satisfies readonly (keyof CardInstance)[];
type StoredCardInstanceExtras = Omit<
  CardInstance,
  (typeof CARD_INSTANCE_ROW_FIELDS)[number]
>;
type StoredCardInstance = [
  instanceId: CardInstance["instanceId"],
  definitionId: CardInstance["definitionId"],
  zoneIndex: number,
  flags: number,
  advancementCounters: number,
  strengthModifier: number,
  extras?: StoredCardInstanceExtras,
];

type BoardCardReferences<Ref> = {
  corp: Omit<GameState["corp"], "identity" | "hq" | "rd" | "archives" | "scoreArea" | "servers"> & {
    identity: Ref;
    hq: Ref[];
    rd: Ref[];
    archives: Ref[];
    scoreArea: Ref[];
    servers: (Omit<GameState["corp"]["servers"][number], "ice" | "root"> & {
      ice: Ref[];
      root: Ref[];
    })[];
  };
  runner: Omit<GameState["runner"], "identity" | "grip" | "stack" | "heap" | "scoreArea" | "rig"> & {
    identity: Ref;
    grip: Ref[];
    stack: Ref[];
    heap: Ref[];
    scoreArea: Ref[];
    rig: { programs: Ref[]; hardware: Ref[]; resources: Ref[] };
  };
  specialZones?: { setAside: Ref[]; removedFromGame: Ref[] };
};

function mapBoardCardReferences<From, To>(
  { corp, runner, specialZones }: BoardCardReferences<From>,
  map: (reference: From) => To,
): BoardCardReferences<To> {
  return {
    corp: {
      ...corp,
      identity: map(corp.identity),
      hq: corp.hq.map(map),
      rd: corp.rd.map(map),
      archives: corp.archives.map(map),
      scoreArea: corp.scoreArea.map(map),
      servers: corp.servers.map((server) => ({
        ...server,
        ice: server.ice.map(map),
        root: server.root.map(map),
      })),
    },
    runner: {
      ...runner,
      identity: map(runner.identity),
      grip: runner.grip.map(map),
      stack: runner.stack.map(map),
      heap: runner.heap.map(map),
      scoreArea: runner.scoreArea.map(map),
      rig: {
        programs: runner.rig.programs.map(map),
        hardware: runner.rig.hardware.map(map),
        resources: runner.rig.resources.map(map),
      },
    },
    ...(specialZones
      ? {
          specialZones: {
            setAside: specialZones.setAside.map(map),
            removedFromGame: specialZones.removedFromGame.map(map),
          },
        }
      : {}),
  };
}

type StoredGameState = Omit<
  GameState,
  | keyof BoardCardReferences<number>
  | "eventLog"
  | "cardInstances"
  | "randomDrawRecords"
  | "aiTurnPlanRandomDrawRecords"
> & BoardCardReferences<number> & {
  cardInstances: StoredCardInstance[];
  cardZones: CardInstance["zone"][];
  randomDrawRecords: StoredRandomDraw[];
  aiTurnPlanRandomDrawRecords?: StoredRandomDraw[];
};

function cardInstanceForStorage(
  [key, instance]: [string, CardInstance],
  encodeZone: (zone: CardInstance["zone"]) => number,
): StoredCardInstance {
  const {
    instanceId,
    definitionId,
    owner,
    controller,
    zone,
    faceup,
    rezzed,
    advancementCounters,
    strengthModifier,
    ...extras
  } = instance;
  if (key !== instanceId || !isCardDefinitionId(definitionId))
    throw invalidStoredGameState("Eine Kartenreferenz im Spielzustand ist ungültig.");
  const flags =
    (faceup ? 1 : 0) |
    (rezzed ? 2 : 0) |
    (owner === "runner" ? 4 : 0) |
    (controller === "runner" ? 8 : 0);
  const row: StoredCardInstance = [
    instanceId,
    definitionId,
    encodeZone(zone),
    flags,
    advancementCounters,
    strengthModifier,
  ];
  if (Object.keys(extras).length > 0) row.push(extras);
  return row;
}

function decodeCardInstanceRows(
  rows: StoredCardInstance[],
  zones: CardInstance["zone"][],
): GameState["cardInstances"] {
  if (!Array.isArray(rows))
    throw invalidStoredGameState("Die SQLite-Karteninstanzen sind ungültig.");
  const seen = new Set<string>();
  return Object.fromEntries(
    rows.map((row): [string, CardInstance] => {
      if (!Array.isArray(row) || (row.length !== 6 && row.length !== 7))
        throw invalidStoredGameState("Eine SQLite-Kartenzeile ist ungültig.");
      const [
        instanceId,
        definitionId,
        zoneIndex,
        flags,
        advancementCounters,
        strengthModifier,
        extras,
      ] = row;
      const zone = zones[zoneIndex];
      if (
        typeof instanceId !== "string" ||
        instanceId.length === 0 ||
        seen.has(instanceId) ||
        !isCardDefinitionId(definitionId) ||
        !Number.isSafeInteger(zoneIndex) ||
        !zone ||
        typeof zone !== "object" ||
        Array.isArray(zone) ||
        !Number.isSafeInteger(flags) ||
        flags < 0 ||
        flags > 15 ||
        !Number.isSafeInteger(advancementCounters) ||
        advancementCounters < 0 ||
        !Number.isFinite(strengthModifier) ||
        (row.length === 7 &&
          (!extras ||
            typeof extras !== "object" ||
            Array.isArray(extras) ||
            CARD_INSTANCE_ROW_FIELDS.some((field) => Object.hasOwn(extras, field))))
      )
        throw invalidStoredGameState("Eine SQLite-Kartenzeile ist ungültig.");
      seen.add(instanceId);
      return [
        instanceId,
        {
          ...extras,
          instanceId,
          definitionId,
          owner: (flags & 4) === 4 ? "runner" : "corp",
          controller: (flags & 8) === 8 ? "runner" : "corp",
          zone:
            zone.side === "special" && zone.returnZone
              ? { ...zone, returnZone: { ...zone.returnZone } }
              : { ...zone },
          faceup: (flags & 1) === 1,
          rezzed: (flags & 2) === 2,
          advancementCounters,
          strengthModifier,
        },
      ];
    }),
  );
}

function gameStateForStorage(
  state: GameState | undefined,
): StoredGameState | undefined {
  if (!state) return undefined;
  const {
    eventLog: _eventLog,
    corp: _corp,
    runner: _runner,
    specialZones: _specialZones,
    cardInstances,
    randomDrawRecords,
    aiTurnPlanRandomDrawRecords,
    ...stateFields
  } = state;
  if (!isRandomCursor(state.randomCounter, randomDrawRecords, "engine"))
    throw invalidStoredGameState("Das SQLite-Zufallsprotokoll ist ungültig.");
  if (
    (aiTurnPlanRandomDrawRecords !== undefined || state.aiTurnPlanRandomCounter !== undefined) &&
    !isRandomCursor(
      state.aiTurnPlanRandomCounter === undefined ? 0 : state.aiTurnPlanRandomCounter,
      aiTurnPlanRandomDrawRecords === undefined ? [] : aiTurnPlanRandomDrawRecords,
      "ai_turn_plan_selection",
    )
  )
    throw invalidStoredGameState("Das SQLite-KI-Zufallsprotokoll ist ungültig.");
  const cardEntries = Object.entries(cardInstances);
  const cardPositions = new Map(
    cardEntries.map(([instanceId], index) => [instanceId, index + 1]),
  );
  const board = mapBoardCardReferences(state, (instanceId) => {
    const position = cardPositions.get(instanceId);
    if (position === undefined)
      throw invalidStoredGameState("Eine Spielzone verweist auf eine fehlende Karteninstanz.");
    return position;
  });
  const zoneIndexes = new Map<string, number>();
  const cardZones: CardInstance["zone"][] = [];

  function encodeZone(zone: CardInstance["zone"]): number {
    const key = JSON.stringify(zone);
    const existing = zoneIndexes.get(key);
    if (existing !== undefined) return existing;
    const index = cardZones.length;
    zoneIndexes.set(key, index);
    cardZones.push(zone);
    return index;
  }

  function encodeDraw(
    draw: GameState["randomDrawRecords"][number],
  ): StoredRandomDraw {
    return [draw.counter, draw.purpose, draw.value];
  }

  return {
    ...stateFields,
    ...board,
    cardInstances: cardEntries.map(
      (entry) => cardInstanceForStorage(entry, encodeZone),
    ),
    cardZones,
    randomDrawRecords: randomDrawRecords.map(encodeDraw),
    ...(aiTurnPlanRandomDrawRecords
      ? {
          aiTurnPlanRandomDrawRecords:
            aiTurnPlanRandomDrawRecords.map(encodeDraw),
        }
      : {}),
  };
}

function invalidStoredGameState(reason: string): StorageError {
  return new StorageError("stored_match_invalid", reason);
}

function assertStoredRandomDraws(
  records: unknown,
  cursor: unknown,
  domain: RandomDomain,
): asserts records is RandomDrawRecord[] {
  if (!isRandomHistory(cursor, records, domain))
    throw invalidStoredGameState("Das SQLite-Zufallsprotokoll ist ungültig.");
}

export function decodeStoredGameState(json: string): GameState {
  let stored: StoredGameState;
  try {
    stored = JSON.parse(json) as StoredGameState;
  } catch {
    throw invalidStoredGameState(
      "Der SQLite-Spielzustand ist kein gültiges JSON.",
    );
  }
  if (
    !stored ||
    typeof stored !== "object" ||
    "eventLog" in stored ||
    (stored.run !== undefined && !isRunId(stored.run?.runId)) ||
    !Array.isArray(stored.cardZones) ||
    "randomPurposes" in stored
  ) {
    throw invalidStoredGameState(
      "Der SQLite-Spielzustand nutzt ein ungültiges Speicherformat.",
    );
  }
  const {
    cardInstances,
    cardZones,
    corp: _corp,
    runner: _runner,
    specialZones: _specialZones,
    randomDrawRecords,
    aiTurnPlanRandomDrawRecords,
    ...stateFields
  } = stored;
  if (
    aiTurnPlanRandomDrawRecords === undefined &&
    stored.aiTurnPlanRandomCounter !== undefined &&
    stored.aiTurnPlanRandomCounter !== 0
  )
    throw invalidStoredGameState("Der SQLite-KI-Zufallszähler hat kein Protokoll.");
  const instances = decodeCardInstanceRows(cardInstances, cardZones);
  const board = mapBoardCardReferences(stored, (position) => {
    if (!Number.isSafeInteger(position) || position < 1 || position > cardInstances.length)
      throw invalidStoredGameState("Eine SQLite-Spielzone verweist auf eine fehlende Kartenzeile.");
    return cardInstances[position - 1]![0];
  });

  function decodeDraws(
    rows: StoredRandomDraw[],
    cursor: number,
    domain: RandomDomain,
  ): RandomDrawRecord[] {
    if (!Array.isArray(rows))
      throw invalidStoredGameState("Das SQLite-Zufallsprotokoll ist ungültig.");
    const draws = rows.map((row) => {
      if (!Array.isArray(row) || row.length !== 3)
        throw invalidStoredGameState(
          "Eine Zeile im SQLite-Zufallsprotokoll ist ungültig.",
        );
      const [counter, purpose, value] = row;
      return {
        counter,
        purpose,
        value,
        ...(domain === "ai_turn_plan_selection" ? { domain } : {}),
      };
    });
    assertStoredRandomDraws(draws, cursor, domain);
    return draws;
  }

  return {
    ...stateFields,
    ...board,
    eventLog: [],
    cardInstances: instances,
    randomDrawRecords: decodeDraws(
      randomDrawRecords,
      stored.randomCounter,
      "engine",
    ),
    ...(aiTurnPlanRandomDrawRecords !== undefined
      ? {
          aiTurnPlanRandomDrawRecords: decodeDraws(
            aiTurnPlanRandomDrawRecords,
            stored.aiTurnPlanRandomCounter === undefined
              ? 0
              : stored.aiTurnPlanRandomCounter,
            "ai_turn_plan_selection",
          ).map((draw) => ({ ...draw, domain: "ai_turn_plan_selection" })),
        }
      : {}),
  };
}

// The connection projection omits private events. Its public journal row
// still carries the same authoritative post-action hash in storage.
function checkSuspendedState(
  state: GameState,
  last: { stateVersionAfter: number; stateHashAfter: string } | undefined,
  snapshot?: { stateHash: string; stateVersion: number },
) {
  if (!state.runnerBadPublicityAttempts &&
      state.pendingChoice?.source !== RUNNER_BAD_PUBLICITY_RESPONSE &&
      !state.pendingRunnerOwnDepartureDamage && !state.pendingRunnerSale &&
      !state.pendingRunnerDeparturePayments &&
      state.pendingChoice?.source !== "runner.departure_order" &&
      !state.imminentEvent?.runnerDepartureDamage &&
      !state.pendingFirstDamageRewards && !state.pendingRunEndCreditRewards &&
      !(state.imminentEvent?.eventType === "runner_installed_trash" &&
        state.imminentEvent.controller === "runner") &&
      state.imminentEvent?.payload.source !== "runner_installation_sale" &&
      state.pendingChoice?.presentationKey !== "pdca_damage_replacement" &&
      state.imminentEvent?.payload.pdcaReturnPhase === undefined) return;
  if (!last || last.stateVersionAfter !== state.stateVersion ||
      (snapshot && (snapshot.stateVersion !== state.stateVersion ||
                    snapshot.stateHash !== last.stateHashAfter)) ||
      hashState(state) !== last.stateHashAfter)
    throw invalidStoredGameState("Die unterbrochene Aktion widerspricht dem gespeicherten Journal.");
}

function currentGameStateFromRow(row: CurrentStateRow): GameState | undefined {
  if (row.gameStateJson === null && row.stateVersion === null) return undefined;
  if (!row.gameStateJson)
    throw invalidStoredGameState("Der aktuelle Spielzustand fehlt in SQLite.");
  const current = decodeStoredGameState(row.gameStateJson);
  if (current.stateVersion !== row.stateVersion)
    throw invalidStoredGameState(
      "Die Zustandsversionen von Match und Spielzustand widersprechen sich in SQLite.",
    );
  return current;
}

function matchCandidateFromRow(row: MatchStateRow): StoredMatch {
  return {
    ...(JSON.parse(row.recordJson) as StoredMatchMetadata),
    gameState: currentGameStateFromRow(row),
  } as StoredMatch;
}

function validateJournalWindow(
  events: readonly { eventIndex: number }[],
  count: number,
  limit: number,
): void {
  if (events.length !== Math.min(count, limit) ||
      events.some(({ eventIndex }, index) => eventIndex !== count - events.length + index))
    throw invalidStoredGameState("Gespeicherte Ereignispositionen passen nicht zur Journalgröße.");
}

function prepareActionState(record: StoredMatch): PreparedActionState {
  if (!record.gameState)
    throw new StorageError("stored_match_invalid", "Delta-Persistenz benötigt einen aktuellen Spielzustand.");
  dedupeStateSnapshots(record);
  return {
    stateHash: hashState(record.gameState),
    gameStateJson: JSON.stringify(gameStateForStorage(record.gameState)),
    snapshots: record.stateSnapshots.map((snapshot) => ({
      snapshot,
      gameStateJson: JSON.stringify(gameStateForStorage(snapshot.gameState)),
    })),
  };
}

function decodePublicEventHistory(json: string, eventIndex: number): StoredPublicEventHistory {
  let value: unknown;
  try { value = JSON.parse(json); }
  catch { throw invalidStoredGameState("Der Ereigniskontext ist kein gültiges JSON."); }
  if (!isStoredPublicEventHistory(value, eventIndex))
    throw invalidStoredGameState("Der Ereigniskontext passt nicht zum gespeicherten Präfix.");
  return value;
}

function aiDecisionTraceRecordFromRow(
  matchId: string,
  row: AiDecisionTraceRow,
): AiDecisionTraceRecord {
  return {
    matchId,
    eventId: row.eventId,
    stateVersion: Number(row.stateVersion),
    matchVersion: Number(row.matchVersion),
    side: row.side,
    turn: Number(row.turn),
    decisionIndex: Number(row.decisionIndex),
    ...(row.selectedActionId ? { selectedActionId: row.selectedActionId } : {}),
    ...(row.selectedActionType
      ? { selectedActionType: row.selectedActionType }
      : {}),
    ...(row.planKind ? { planKind: row.planKind } : {}),
    ...(typeof row.score === "number" ? { score: row.score } : {}),
    ...(typeof row.confidence === "number"
      ? { confidence: row.confidence }
      : {}),
    createdAt: row.createdAt,
    schemaVersion: row.schemaVersion,
    traceJson: JSON.parse(row.traceJson) as Record<string, unknown>,
  };
}

function hydrateSnapshotGameState(
  state: GameState,
  eventLog: GameEvent[] | undefined,
): GameState {
  if (!eventLog) return state;
  return {
    ...state,
    eventLog: eventLog.filter(
      (event) => event.stateVersionAfter <= state.stateVersion,
    ),
  };
}

function compactRecordForStorage(record: StoredMatch): StoredMatchMetadata {
  const {
    actionPersistenceBaseline: _actionPersistenceBaseline,
    publicHistoryPrefix: _publicHistoryPrefix,
    connectionGripReceipts: _connectionGripReceipts,
    gameState: _gameState,
    ...persistedRecord
  } = record;
  return {
    ...persistedRecord,
    eventLog: [],
    actionReceipts: [],
    undoSnapshots: [],
    stateSnapshots: [],
    aiDecisionTraces: [],
  };
}

function aiDecisionTraceIndexEntry(
  trace: AiDecisionTraceRecord,
): StorageMaintenanceAiDecisionTraceIndexEntry {
  return {
    matchId: trace.matchId,
    eventId: trace.eventId,
    stateVersion: trace.stateVersion,
    matchVersion: trace.matchVersion,
    side: trace.side,
    turn: trace.turn,
    decisionIndex: trace.decisionIndex,
    ...(trace.selectedActionId
      ? { selectedActionId: trace.selectedActionId }
      : {}),
    ...(trace.selectedActionType
      ? { selectedActionType: trace.selectedActionType }
      : {}),
    ...(trace.planKind ? { planKind: trace.planKind } : {}),
    ...(trace.score !== undefined ? { score: trace.score } : {}),
    ...(trace.confidence !== undefined ? { confidence: trace.confidence } : {}),
    createdAt: trace.createdAt,
    schemaVersion: trace.schemaVersion,
    meta: traceMeta(trace.traceJson),
    auditAvailability: historicalAuditAvailability(trace.traceJson),
  };
}

function historicalAuditAvailability(
  traceJson: Record<string, unknown>,
): StorageMaintenanceAiDecisionTraceIndexEntry["auditAvailability"] {
  const audit = historicalAuditFromTrace(traceJson);
  if (!audit) {
    const unavailable = unavailableHistoricalAudit().availability;
    return {
      schemaVersion: "netgrid-decision-audit-availability-v1",
      historicalLegalActions: unavailable.historicalLegalActions,
      engineEvidence: unavailable.engineEvidence,
      analysisSnapshot: unavailable.analysisSnapshot,
      runAndEncounterProjection: unavailable.runAndEncounterProjection,
      checkpointCapture: unavailable.checkpointCapture,
    };
  }
  return {
    schemaVersion: "netgrid-decision-audit-availability-v1",
    historicalLegalActions: {
      status: "persisted",
      schemaVersion: audit.legalActions.schemaVersion,
    },
    engineEvidence: {
      status: "persisted",
      schemaVersion: audit.engineEvidence.schemaVersion,
    },
    analysisSnapshot: {
      status: "persisted",
      schemaVersion: audit.analysisSnapshot.schemaVersion,
    },
    runAndEncounterProjection: {
      status: audit.runAndEncounterProjection.status,
      schemaVersion: audit.runAndEncounterProjection.schemaVersion,
      ...(audit.runAndEncounterProjection.status === "unavailable"
        ? { reason: audit.runAndEncounterProjection.reason }
        : {}),
    },
    checkpointCapture: audit.checkpointCapture
      ? {
          status: "persisted",
          schemaVersion: audit.checkpointCapture.schemaVersion,
        }
      : {
          status: "unavailable",
          reason: "historical_checkpoint_capture_not_persisted",
        },
  };
}

function traceMeta(
  traceJson: Record<string, unknown>,
): Record<string, unknown> {
  const meta: Record<string, unknown> = {};
  for (const key of [
    "schemaVersion",
    "debugSchemaVersion",
    "actor",
    "aiLevel",
    "summary",
    "planKind",
    "selectedActionType",
    "score",
    "confidence",
    "fallbackUsed",
    "timeoutUsed",
  ] as const) {
    const value = traceJson[key];
    if (value !== undefined) meta[key] = value;
  }
  const attempt = traceJson.attempt;
  if (attempt && typeof attempt === "object" && !Array.isArray(attempt))
    meta.attempt = attempt;
  for (const key of ["visibleReasons", "warnings", "longTermPlan"] as const) {
    const value = traceJson[key];
    if (Array.isArray(value)) meta[key] = value.slice(0, 6);
  }
  return meta;
}

function clone<T>(value: T): T {
  return structuredClone(value) as T;
}

function scalarNumber(row: unknown): number {
  const value = (row as { value?: number | bigint | null } | undefined)?.value;
  return Number(value ?? 0);
}
