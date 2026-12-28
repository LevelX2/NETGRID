import type { DatabaseSync } from "node:sqlite";
import {
  openSqliteAccountDatabase,
  runSqliteTransaction,
} from "./storage-sqlite";
import {
  DEFAULT_MATCH_INTERRUPTION_POLICY,
  MAX_CONSCIOUS_STORAGE_DAYS,
} from "./match-interruption-policy";

/** Shared reservation owner, not a second Match/Series/GameState store.
 * All helpers suffixed InTransaction are synchronous and must run within the
 * caller's existing BEGIN IMMEDIATE (e.g. Sealed creation before production).
 */
export const DEFAULT_ENCOUNTER_RETENTION_DAYS =
  DEFAULT_MATCH_INTERRUPTION_POLICY.consciousStorageDays;
export const DEFAULT_ENCOUNTER_LIMIT =
  DEFAULT_MATCH_INTERRUPTION_POLICY.maxStoredHumanMatchesPerHost;
const DAY_MS = 86_400_000;

export type EncounterStorageState =
  | "preparing"
  | "saved"
  | "active"
  | "released"
  | "expired";
export type EncounterRetentionKind = "preparation" | "conscious" | "technical";
export type EncounterStorageRecord = Readonly<{
  encounterId: string;
  mode: "sealed" | "constructed";
  kind: "solo" | "pvp";
  accountIds: readonly string[];
  state: EncounterStorageState;
  retentionKind: EncounterRetentionKind;
  createdAtMs: number;
  savedAtMs: number;
  expiresAtMs: number | null;
  matchId: string | null;
  terminalAtMs: number | null;
  finalizedAtMs: number | null;
}>;
export type EncounterReservationInput = Readonly<{
  encounterId: string;
  mode: EncounterStorageRecord["mode"];
  kind: EncounterStorageRecord["kind"];
  accountIds: readonly string[];
  state: "preparing" | "saved";
  nowMs: number;
  retentionDays: number;
  maxSavedSolo?: number;
  maxTotal?: number;
  matchId?: string;
  /** Trusted exact conscious deadline if already computed by lifecycle owner. */
  expiresAtMs?: number;
}>;
export type EncounterTechnicalInput = EncounterReservationInput &
  Readonly<{
    state: "saved";
    /** The current short technical promise, never converted into a long one. */
    expiresAtMs: number;
  }>;
export type EncounterAdoptionInput = Omit<
  EncounterReservationInput,
  "state" | "expiresAtMs"
> &
  Readonly<{
    state: "preparing" | "saved" | "active";
    createdAtMs: number;
    savedAtMs?: number;
    expiresAtMs?: number | null;
    retentionKind?: EncounterRetentionKind;
  }>;
export type EncounterStorageCount = Readonly<{
  used: number;
  total: number;
  remaining: number;
  savedSolo: number;
}>;

export class EncounterStorageError extends Error {
  constructor(
    readonly code:
      | "encounter_storage_full"
      | "encounter_solo_storage_full"
      | "encounter_expired"
      | "encounter_conflict"
      | "encounter_not_found"
      | "encounter_invalid",
  ) {
    super(code);
    this.name = "EncounterStorageError";
  }
}
function fail(code: EncounterStorageError["code"]): never {
  throw new EncounterStorageError(code);
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS encounter_storage (
  encounter_id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK(mode IN ('sealed','constructed')),
  kind TEXT NOT NULL CHECK(kind IN ('solo','pvp')),
  state TEXT NOT NULL CHECK(state IN ('preparing','saved','active','released','expired')),
  retention_kind TEXT NOT NULL CHECK(retention_kind IN ('preparation','conscious','technical')),
  created_at_ms INTEGER NOT NULL,
  saved_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER,
  match_id TEXT,
  terminal_at_ms INTEGER,
  finalized_at_ms INTEGER,
  CHECK(state NOT IN ('preparing','saved') OR expires_at_ms IS NOT NULL),
  CHECK(state NOT IN ('released','expired') OR terminal_at_ms IS NOT NULL),
  CHECK(state <> 'active' OR expires_at_ms IS NULL)
);
CREATE TABLE IF NOT EXISTS encounter_storage_accounts (
  encounter_id TEXT NOT NULL REFERENCES encounter_storage(encounter_id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  PRIMARY KEY(encounter_id,account_id)
);
CREATE INDEX IF NOT EXISTS encounter_storage_by_account ON encounter_storage_accounts(account_id,encounter_id);
CREATE INDEX IF NOT EXISTS encounter_storage_by_expiry ON encounter_storage(state,expires_at_ms);
`;

/** Account identifiers are logical, trusted bindings supplied by the existing
 * Account/Match authority; a separate configured account DB can coexist with
 * the Match SQLite path. There is deliberately no synthetic match record. */
export function ensureEncounterStorageSchema(db: DatabaseSync): void {
  db.exec(SCHEMA);
}
type EncounterRow = {
  encounter_id: string;
  mode: EncounterStorageRecord["mode"];
  kind: EncounterStorageRecord["kind"];
  state: EncounterStorageState;
  retention_kind: EncounterRetentionKind;
  created_at_ms: number;
  saved_at_ms: number;
  expires_at_ms: number | null;
  match_id: string | null;
  terminal_at_ms: number | null;
  finalized_at_ms: number | null;
};
function rowRecord(
  db: DatabaseSync,
  row: EncounterRow,
): EncounterStorageRecord {
  const members = db
    .prepare(
      "SELECT account_id FROM encounter_storage_accounts WHERE encounter_id=? ORDER BY account_id",
    )
    .all(row.encounter_id) as { account_id: string }[];
  return {
    encounterId: row.encounter_id,
    mode: row.mode,
    kind: row.kind,
    accountIds: members.map((m) => m.account_id),
    state: row.state,
    retentionKind: row.retention_kind,
    createdAtMs: row.created_at_ms,
    savedAtMs: row.saved_at_ms,
    expiresAtMs: row.expires_at_ms,
    matchId: row.match_id,
    terminalAtMs: row.terminal_at_ms,
    finalizedAtMs: row.finalized_at_ms,
  };
}
function rawLoad(
  db: DatabaseSync,
  id: string,
): EncounterStorageRecord | undefined {
  const row = db
    .prepare("SELECT * FROM encounter_storage WHERE encounter_id=?")
    .get(id) as EncounterRow | undefined;
  return row ? rowRecord(db, row) : undefined;
}
function time(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) fail("encounter_invalid");
  return value;
}
function limit(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0 || value > 100)
    fail("encounter_invalid");
  return value;
}
function days(value: number): number {
  if (
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > MAX_CONSCIOUS_STORAGE_DAYS
  )
    fail("encounter_invalid");
  return value;
}
function deadline(at: number, retentionDays: number) {
  return time(time(at) + days(retentionDays) * DAY_MS);
}
function inputAccounts(
  input: Pick<
    EncounterReservationInput,
    | "encounterId"
    | "accountIds"
    | "kind"
    | "mode"
    | "nowMs"
    | "retentionDays"
    | "maxTotal"
    | "maxSavedSolo"
    | "matchId"
  >,
  singlePvpMode?: EncounterStorageRecord["mode"],
): string[] {
  time(input.nowMs);
  days(input.retentionDays);
  limit(input.maxTotal ?? DEFAULT_ENCOUNTER_LIMIT);
  if (input.maxSavedSolo !== undefined) limit(input.maxSavedSolo);
  if (
    typeof input.encounterId !== "string" ||
    !input.encounterId.trim() ||
    (input.mode !== "sealed" && input.mode !== "constructed") ||
    (input.kind !== "solo" && input.kind !== "pvp") ||
    (input.matchId !== undefined &&
      (typeof input.matchId !== "string" || !input.matchId.trim())) ||
    !Array.isArray(input.accountIds) ||
    input.accountIds.some((id) => typeof id !== "string" || !id.trim())
  )
    fail("encounter_invalid");
  const accountIds = [...new Set(input.accountIds)].sort();
  if (
    accountIds.length !== input.accountIds.length ||
    (accountIds.length !== (input.kind === "solo" ? 1 : 2) &&
      !(
        input.mode === singlePvpMode &&
        input.kind === "pvp" &&
        accountIds.length === 1
      ))
  )
    fail("encounter_invalid");
  return accountIds;
}
function sameMembers(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}
function assertSame(
  existing: EncounterStorageRecord,
  input: Pick<EncounterReservationInput, "mode" | "kind" | "matchId">,
  accountIds: readonly string[],
): void {
  if (
    existing.mode !== input.mode ||
    existing.kind !== input.kind ||
    !sameMembers(existing.accountIds, accountIds) ||
    (existing.matchId !== null &&
      input.matchId !== undefined &&
      existing.matchId !== input.matchId)
  )
    fail("encounter_conflict");
}
function notTerminal(record: EncounterStorageRecord): void {
  if (record.state === "expired") fail("encounter_expired");
  if (record.state === "released") fail("encounter_conflict");
}
function counted(record: EncounterStorageRecord): boolean {
  return (
    record.state === "preparing" ||
    record.state === "saved" ||
    (record.state === "active" && record.mode === "sealed")
  );
}

/** Release slots exactly once at the absolute deadline; no playing encounter
 * has a storage expiry. Expired records remain as durable finalization work
 * until the owning Match/Sealed service confirms completion. */
function markDue(db: DatabaseSync, nowMs: number): void {
  time(nowMs);
  db.prepare(
    `UPDATE encounter_storage SET state='expired',terminal_at_ms=expires_at_ms
    WHERE state IN ('preparing','saved') AND expires_at_ms<=?`,
  ).run(nowMs);
}
export function expireEncounterStorageInTransaction(
  db: DatabaseSync,
  nowMs: number,
): EncounterStorageRecord[] {
  markDue(db, nowMs);
  return (
    db
      .prepare(
        "SELECT * FROM encounter_storage WHERE state='expired' AND finalized_at_ms IS NULL ORDER BY terminal_at_ms,encounter_id",
      )
      .all() as EncounterRow[]
  ).map((row) => rowRecord(db, row));
}
export function finalizeExpiredEncounterInTransaction(
  db: DatabaseSync,
  encounterId: string,
  nowMs: number,
): boolean {
  markDue(db, nowMs);
  return (
    Number(
      db
        .prepare(
          "UPDATE encounter_storage SET finalized_at_ms=? WHERE encounter_id=? AND state='expired' AND finalized_at_ms IS NULL",
        )
        .run(nowMs, encounterId).changes,
    ) === 1
  );
}
export function loadEncounterInTransaction(
  db: DatabaseSync,
  encounterId: string,
  nowMs: number,
): EncounterStorageRecord | undefined {
  markDue(db, nowMs);
  return rawLoad(db, encounterId);
}
/** Reconciliation only; includes uncounted active Constructed. */
export function listOpenEncountersInTransaction(
  db: DatabaseSync,
  nowMs: number,
): EncounterStorageRecord[] {
  markDue(db, nowMs);
  return (
    db
      .prepare(
        "SELECT * FROM encounter_storage WHERE state IN ('preparing','saved','active') ORDER BY created_at_ms,encounter_id",
      )
      .all() as EncounterRow[]
  ).map((row) => rowRecord(db, row));
}
export function listEncountersForAccountInTransaction(
  db: DatabaseSync,
  accountId: string,
  nowMs: number,
): EncounterStorageRecord[] {
  markDue(db, nowMs);
  const rows = db
    .prepare(
      `SELECT e.* FROM encounter_storage e JOIN encounter_storage_accounts a ON a.encounter_id=e.encounter_id
    WHERE a.account_id=? AND (e.state IN ('preparing','saved') OR (e.state='active' AND e.mode='sealed'))
    ORDER BY e.created_at_ms,e.encounter_id`,
    )
    .all(accountId) as EncounterRow[];
  return rows.map((row) => rowRecord(db, row));
}
export function countEncounterSlotsInTransaction(
  db: DatabaseSync,
  accountId: string,
  nowMs: number,
  maxTotal = DEFAULT_ENCOUNTER_LIMIT,
): EncounterStorageCount {
  limit(maxTotal);
  const records = listEncountersForAccountInTransaction(db, accountId, nowMs);
  return {
    used: records.length,
    total: maxTotal,
    remaining: Math.max(0, maxTotal - records.length),
    savedSolo: records.filter((r) => r.kind === "solo" && r.state === "saved")
      .length,
  };
}
function assertCapacity(
  db: DatabaseSync,
  input: EncounterReservationInput,
  accountIds: readonly string[],
  previous?: EncounterStorageRecord,
): void {
  const totalCap = input.maxTotal ?? DEFAULT_ENCOUNTER_LIMIT;
  for (const accountId of accountIds) {
    const slots = countEncounterSlotsInTransaction(
      db,
      accountId,
      input.nowMs,
      totalCap,
    );
    // A reserved Sealed session can continue despite a lowered total cap.
    if (!previous || !counted(previous)) {
      if (slots.used >= totalCap) fail("encounter_storage_full");
    }
    if (
      input.state === "saved" &&
      input.kind === "solo" &&
      input.maxSavedSolo !== undefined &&
      previous?.state !== "saved" &&
      slots.savedSolo >= input.maxSavedSolo
    )
      fail("encounter_solo_storage_full");
  }
}
function insert(
  db: DatabaseSync,
  record: EncounterStorageRecord,
): EncounterStorageRecord {
  db.prepare(
    `INSERT INTO encounter_storage
    (encounter_id,mode,kind,state,retention_kind,created_at_ms,saved_at_ms,expires_at_ms,match_id,terminal_at_ms,finalized_at_ms)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    record.encounterId,
    record.mode,
    record.kind,
    record.state,
    record.retentionKind,
    record.createdAtMs,
    record.savedAtMs,
    record.expiresAtMs,
    record.matchId,
    record.terminalAtMs,
    record.finalizedAtMs,
  );
  const member = db.prepare(
    "INSERT INTO encounter_storage_accounts(encounter_id,account_id) VALUES (?,?)",
  );
  for (const id of record.accountIds) member.run(record.encounterId, id);
  return record;
}
function initial(
  input: EncounterReservationInput,
  accounts: string[],
  retentionKind: EncounterRetentionKind,
  expiresAtMs: number,
): EncounterStorageRecord {
  return {
    encounterId: input.encounterId,
    mode: input.mode,
    kind: input.kind,
    accountIds: accounts,
    state: input.state,
    retentionKind,
    createdAtMs: input.nowMs,
    savedAtMs: input.nowMs,
    expiresAtMs,
    matchId: input.matchId ?? null,
    terminalAtMs: null,
    finalizedAtMs: null,
  };
}

/** Atomically reserve all accounts before creating actual pool/saved data.
 * Repeated creation of a known encounter never changes its original promise. */
export function reserveEncounterInTransaction(
  db: DatabaseSync,
  input: EncounterReservationInput & { pendingSealedInvitation?: true },
): EncounterStorageRecord {
  const pending = input.pendingSealedInvitation;
  const accounts = inputAccounts(input, pending ? "sealed" : undefined);
  if (
    pending &&
    (input.mode !== "sealed" ||
      input.kind !== "pvp" ||
      input.state !== "preparing" ||
      accounts.length !== 1 ||
      input.matchId !== undefined)
  )
    fail("encounter_invalid");
  if (input.state !== "preparing" && input.state !== "saved")
    fail("encounter_invalid");
  if (input.state === "preparing" && input.mode !== "sealed")
    fail("encounter_invalid");
  markDue(db, input.nowMs);
  const existing = rawLoad(db, input.encounterId);
  if (existing) {
    assertSame(existing, input, accounts);
    notTerminal(existing);
    return existing;
  }
  const exactDeadline =
    input.state === "saved" && input.expiresAtMs !== undefined
      ? time(input.expiresAtMs)
      : deadline(input.nowMs, input.retentionDays);
  if (exactDeadline <= input.nowMs) fail("encounter_expired");
  assertCapacity(db, input, accounts);
  return insert(
    db,
    initial(
      input,
      accounts,
      input.state === "preparing" ? "preparation" : "conscious",
      exactDeadline,
    ),
  );
}

/** The inviter's place is already counted. Only the joining account needs
 * a free place. The caller binds the participant in this same transaction. */
export function acceptSealedInvitationInTransaction(
  db: DatabaseSync,
  input: EncounterReservationInput,
): void {
  const accounts = inputAccounts(input);
  const [owner, guest] = input.accountIds;
  if (
    input.kind !== "pvp" ||
    input.mode !== "sealed" ||
    input.state !== "preparing" ||
    input.matchId !== undefined ||
    accounts.length !== 2 ||
    !owner ||
    !guest
  )
    return fail("encounter_invalid");
  const existing = loadEncounterInTransaction(
    db,
    input.encounterId,
    input.nowMs,
  );
  if (!existing) return fail("encounter_not_found");
  notTerminal(existing);
  if (
    existing.state !== "preparing" ||
    existing.matchId !== null ||
    existing.mode !== "sealed" ||
    existing.kind !== "pvp" ||
    !sameMembers(existing.accountIds, [owner])
  )
    fail("encounter_conflict");
  assertCapacity(db, input, [guest]);
  db.prepare(
    "INSERT INTO encounter_storage_accounts(encounter_id,account_id) VALUES (?,?)",
  ).run(input.encounterId, guest);
  db.prepare(
    "UPDATE encounter_storage SET saved_at_ms=?,expires_at_ms=? WHERE encounter_id=?",
  ).run(
    input.nowMs,
    deadline(input.nowMs, input.retentionDays),
    input.encounterId,
  );
}

/** Save a genuinely active encounter. Constructed active holds no storage
 * place and re-checks both accounts. Sealed active still holds its own place.
 * A retry of an already saved record is not a new promise, even after a
 * setting changed. Neither this nor mere opening can revive expired data. */
export function saveEncounterInTransaction(
  db: DatabaseSync,
  input: EncounterReservationInput,
): EncounterStorageRecord {
  if (input.state !== "saved") fail("encounter_invalid");
  return saveWithDeadline(
    db,
    input,
    "conscious",
    input.expiresAtMs === undefined
      ? deadline(input.nowMs, input.retentionDays)
      : time(input.expiresAtMs),
  );
}
function saveWithDeadline(
  db: DatabaseSync,
  input: EncounterReservationInput,
  retentionKind: EncounterRetentionKind,
  expiresAtMs: number,
): EncounterStorageRecord {
  const accounts = inputAccounts(
    input,
    retentionKind === "technical" ? "constructed" : undefined,
  );
  time(expiresAtMs);
  markDue(db, input.nowMs);
  const existing = rawLoad(db, input.encounterId);
  if (existing) {
    assertSame(existing, input, accounts);
    notTerminal(existing);
    if (existing.state === "saved") return existing;
    if (existing.state !== "active") fail("encounter_conflict");
    if (expiresAtMs <= input.nowMs) fail("encounter_expired");
    assertCapacity(db, input, accounts, existing);
    db.prepare(
      `UPDATE encounter_storage SET state='saved',retention_kind=?,saved_at_ms=?,expires_at_ms=?,match_id=?
      WHERE encounter_id=? AND state='active'`,
    ).run(
      retentionKind,
      input.nowMs,
      expiresAtMs,
      input.matchId ?? existing.matchId,
      input.encounterId,
    );
    return rawLoad(db, input.encounterId)!;
  }
  if (expiresAtMs <= input.nowMs) fail("encounter_expired");
  assertCapacity(db, input, accounts);
  return insert(db, initial(input, accounts, retentionKind, expiresAtMs));
}

/** A technical disconnect carries the short existing promise, not the
 * conscious retention interval. Deliberate save/resume owners stay separate. */
export function reserveTechnicalEncounterInTransaction(
  db: DatabaseSync,
  input: EncounterTechnicalInput,
): EncounterStorageRecord {
  if (input.state !== "saved") fail("encounter_invalid");
  return saveWithDeadline(db, input, "technical", input.expiresAtMs);
}

/** For genuine already-saved/prepared encounters from before the common
 * ledger. No cap check/eviction and no rewriting an existing deadline. The
 * caller provides the prior creation/save clock; a previous short technical
 * deadline stays exact. Existing over-limit records remain continuable. */
export function adoptExistingEncounterInTransaction(
  db: DatabaseSync,
  input: EncounterAdoptionInput,
): EncounterStorageRecord {
  const accounts = inputAccounts(
    input,
    input.retentionKind === "technical" ? "constructed" : undefined,
  );
  if (
    input.state !== "preparing" &&
    input.state !== "saved" &&
    input.state !== "active"
  )
    fail("encounter_invalid");
  if (input.state === "preparing" && input.mode !== "sealed")
    fail("encounter_invalid");
  const createdAtMs = time(input.createdAtMs),
    savedAtMs = time(input.savedAtMs ?? createdAtMs);
  if (createdAtMs > savedAtMs || savedAtMs > input.nowMs)
    fail("encounter_invalid");
  const retentionKind =
    input.retentionKind ??
    (input.state === "preparing" ? "preparation" : "conscious");
  if (!["preparation", "conscious", "technical"].includes(retentionKind))
    fail("encounter_invalid");
  const expiresAtMs =
    input.state === "active"
      ? null
      : input.expiresAtMs === undefined
        ? deadline(savedAtMs, input.retentionDays)
        : input.expiresAtMs;
  if (
    input.state !== "active" &&
    (expiresAtMs === null || time(expiresAtMs) < savedAtMs)
  )
    fail("encounter_invalid");
  markDue(db, input.nowMs);
  const previous = rawLoad(db, input.encounterId);
  if (previous) {
    assertSame(previous, input, accounts);
    return previous;
  }
  const due = expiresAtMs !== null && expiresAtMs <= input.nowMs;
  return insert(db, {
    encounterId: input.encounterId,
    mode: input.mode,
    kind: input.kind,
    accountIds: accounts,
    state: due ? "expired" : input.state,
    retentionKind,
    createdAtMs,
    savedAtMs,
    expiresAtMs,
    matchId: input.matchId ?? null,
    terminalAtMs: due ? expiresAtMs : null,
    finalizedAtMs: null,
  });
}

/** One-time startup migration for an already persisted S3 match whose
 * legacy Sealed session was initially adopted as a preparation. The match
 * owner must verify the persisted match state and its original deadline;
 * ordinary preparation starts must use markEncounterActiveInTransaction.
 */
export function adoptBoundLegacyMatchInTransaction(
  db: DatabaseSync,
  encounterId: string,
  matchId: string,
  existingPersistedState: "active" | "saved",
  persistedStartedAtMs: number,
  exactExpiresAtMs: number | null,
  retentionKind: "technical" | "conscious",
  nowMs: number,
): EncounterStorageRecord {
  time(persistedStartedAtMs);
  time(nowMs);
  if (
    !matchId.trim() ||
    persistedStartedAtMs > nowMs ||
    (existingPersistedState !== "active" &&
      existingPersistedState !== "saved") ||
    (retentionKind !== "technical" && retentionKind !== "conscious") ||
    (existingPersistedState === "active"
      ? exactExpiresAtMs !== null
      : exactExpiresAtMs === null ||
        time(exactExpiresAtMs) < persistedStartedAtMs)
  )
    fail("encounter_invalid");
  markDue(db, nowMs);
  const existing = rawLoad(db, encounterId);
  if (!existing) fail("encounter_not_found");
  if (
    existing.mode !== "sealed" ||
    existing.matchId !== matchId ||
    existing.retentionKind !== "preparation" ||
    (existing.state !== "preparing" && existing.state !== "expired") ||
    persistedStartedAtMs < existing.createdAtMs
  )
    fail("encounter_conflict");
  if (existing.finalizedAtMs !== null) fail("encounter_expired");
  const due = exactExpiresAtMs !== null && exactExpiresAtMs <= nowMs;
  db.prepare(
    `UPDATE encounter_storage SET state=?,retention_kind=?,saved_at_ms=?,expires_at_ms=?,terminal_at_ms=?,finalized_at_ms=NULL
    WHERE encounter_id=?`,
  ).run(
    due ? "expired" : existingPersistedState,
    retentionKind,
    persistedStartedAtMs,
    exactExpiresAtMs,
    due ? exactExpiresAtMs : null,
    encounterId,
  );
  return rawLoad(db, encounterId)!;
}

/** Only an actual confirmed start/resume invokes this. The earlier saved
 * expiry no longer applies while playing. Constructed is uncounted in active
 * state, so later conscious saving can reuse the same stable encounter ID. */
export function markEncounterActiveInTransaction(
  db: DatabaseSync,
  encounterId: string,
  nowMs: number,
  matchId?: string,
): EncounterStorageRecord {
  markDue(db, nowMs);
  const existing = rawLoad(db, encounterId);
  if (!existing) fail("encounter_not_found");
  notTerminal(existing);
  if (matchId !== undefined && (typeof matchId !== "string" || !matchId.trim()))
    fail("encounter_invalid");
  if (
    existing.matchId !== null &&
    matchId !== undefined &&
    existing.matchId !== matchId
  )
    fail("encounter_conflict");
  if (
    existing.state === "active" &&
    existing.matchId === (matchId ?? existing.matchId)
  )
    return existing;
  db.prepare(
    "UPDATE encounter_storage SET state='active',expires_at_ms=NULL,match_id=? WHERE encounter_id=?",
  ).run(matchId ?? existing.matchId, encounterId);
  return rawLoad(db, encounterId)!;
}

/** Reconcile the narrow separate-DB race: an already-persisted authoritative
 * Match resume committed strictly before the prior promise expired, but the
 * common ledger was checked before the post-commit active marker. Only the
 * owning Match service may supply its actual persisted resume instant.
 * Never revive an unbound, expired-at-resume or finalized encounter. */
export function reconcileActiveEncounterInTransaction(
  db: DatabaseSync,
  encounterId: string,
  matchId: string,
  resumedAtMs: number,
  nowMs: number,
): EncounterStorageRecord {
  time(resumedAtMs);
  time(nowMs);
  if (resumedAtMs > nowMs || !matchId.trim()) fail("encounter_invalid");
  markDue(db, nowMs);
  const existing = rawLoad(db, encounterId);
  if (!existing) fail("encounter_not_found");
  if (existing.matchId === null || existing.matchId !== matchId)
    fail("encounter_conflict");
  if (existing.state === "active") return existing;
  if (existing.state === "released") fail("encounter_conflict");
  if (existing.state !== "saved" && existing.state !== "expired")
    fail("encounter_conflict");
  if (
    existing.finalizedAtMs !== null ||
    existing.expiresAtMs === null ||
    resumedAtMs >= existing.expiresAtMs ||
    resumedAtMs < existing.savedAtMs
  )
    fail(
      existing.state === "expired" ||
        (existing.expiresAtMs !== null && resumedAtMs >= existing.expiresAtMs)
        ? "encounter_expired"
        : "encounter_conflict",
    );
  db.prepare(
    "UPDATE encounter_storage SET state='active',expires_at_ms=NULL,terminal_at_ms=NULL,finalized_at_ms=NULL WHERE encounter_id=?",
  ).run(encounterId);
  return rawLoad(db, encounterId)!;
}

/** Stable series reservation, explicit CAS on the already authenticated
 * predecessor/next-match relationship produced by the normal series owner.
 * The ledger records the current match only, never creates a second series. */
export function bindNextMatchInTransaction(
  db: DatabaseSync,
  encounterId: string,
  expectedPreviousMatchId: string,
  nextMatchId: string,
  nowMs: number,
  options: { resumeSaved?: boolean; committedAtMs?: number } = {},
): EncounterStorageRecord {
  if (
    !expectedPreviousMatchId.trim() ||
    !nextMatchId.trim() ||
    expectedPreviousMatchId === nextMatchId
  )
    fail("encounter_invalid");
  markDue(db, nowMs);
  const existing = rawLoad(db, encounterId);
  if (!existing) fail("encounter_not_found");
  if (existing.state === "active" && existing.matchId === nextMatchId)
    return existing;
  const committedAt = options.committedAtMs;
  const recoveredExpiredCommit =
    options.resumeSaved === true &&
    existing.state === "expired" &&
    existing.finalizedAtMs === null &&
    existing.retentionKind === "conscious" &&
    existing.expiresAtMs !== null &&
    existing.matchId === expectedPreviousMatchId &&
    committedAt !== undefined &&
    Number.isSafeInteger(committedAt) &&
    committedAt >= existing.savedAtMs &&
    committedAt < existing.expiresAtMs &&
    committedAt <= nowMs;
  if (!recoveredExpiredCommit) notTerminal(existing);
  const resumeSaved =
    options.resumeSaved === true &&
    existing.state === "saved" &&
    existing.retentionKind === "conscious";
  if (existing.state !== "active" && !resumeSaved && !recoveredExpiredCommit)
    fail("encounter_conflict");
  if (existing.matchId !== expectedPreviousMatchId) fail("encounter_conflict");
  const changed = db
    .prepare(
      `UPDATE encounter_storage SET match_id=?,state='active',expires_at_ms=NULL,
        terminal_at_ms=NULL,finalized_at_ms=NULL WHERE encounter_id=? AND state=? AND match_id=?`,
    )
    .run(nextMatchId, encounterId, existing.state, expectedPreviousMatchId);
  if (Number(changed.changes) !== 1) fail("encounter_conflict");
  return rawLoad(db, encounterId)!;
}

/** Completion or intentional cancellation releases an encounter only once.
 * Pending expired records are finalized by the separate expiry owner hook. */
export function releaseEncounterInTransaction(
  db: DatabaseSync,
  encounterId: string,
  nowMs: number,
): boolean {
  markDue(db, nowMs);
  return (
    Number(
      db
        .prepare(
          `UPDATE encounter_storage SET state='released',terminal_at_ms=?,finalized_at_ms=?
    WHERE encounter_id=? AND state IN ('preparing','saved','active')`,
        )
        .run(nowMs, nowMs, encounterId).changes,
    ) === 1
  );
}

function sameBinding(
  a: EncounterStorageRecord,
  b: EncounterStorageRecord,
): boolean {
  return (
    a.encounterId === b.encounterId &&
    a.mode === b.mode &&
    a.kind === b.kind &&
    sameMembers(a.accountIds, b.accountIds) &&
    a.createdAtMs === b.createdAtMs
  );
}
function sameRecord(
  a: EncounterStorageRecord,
  b: EncounterStorageRecord,
): boolean {
  return (
    sameBinding(a, b) &&
    a.state === b.state &&
    a.retentionKind === b.retentionKind &&
    a.savedAtMs === b.savedAtMs &&
    a.expiresAtMs === b.expiresAtMs &&
    a.matchId === b.matchId &&
    a.terminalAtMs === b.terminalAtMs &&
    a.finalizedAtMs === b.finalizedAtMs
  );
}
function restore(
  db: DatabaseSync,
  previous: EncounterStorageRecord,
  nowMs: number,
): void {
  const due =
    previous.expiresAtMs !== null &&
    previous.expiresAtMs <= nowMs &&
    (previous.state === "saved" || previous.state === "preparing");
  db.prepare(
    `UPDATE encounter_storage SET state=?,retention_kind=?,saved_at_ms=?,expires_at_ms=?,match_id=?,terminal_at_ms=?,finalized_at_ms=?
    WHERE encounter_id=?`,
  ).run(
    due ? "expired" : previous.state,
    previous.retentionKind,
    previous.savedAtMs,
    previous.expiresAtMs,
    previous.matchId,
    due ? previous.expiresAtMs : previous.terminalAtMs,
    previous.finalizedAtMs,
    previous.encounterId,
  );
}
/** Internal compensation only after verified Match persistence failure.
 * Restores the exact prior deadline, never a new interval. Match admission
 * owner serializes the operation; matching active binding prevents stale
 * rollback from altering another or terminal encounter. */
export function rollbackActivationInTransaction(
  db: DatabaseSync,
  previous: EncounterStorageRecord,
  nowMs: number,
  expectedMatchId: string | null = previous.matchId,
): boolean {
  markDue(db, nowMs);
  const current = rawLoad(db, previous.encounterId);
  if (
    !current ||
    current.state !== "active" ||
    (previous.state !== "preparing" && previous.state !== "saved") ||
    !sameBinding(current, previous) ||
    current.savedAtMs !== previous.savedAtMs ||
    current.retentionKind !== previous.retentionKind ||
    current.matchId !== expectedMatchId
  )
    return false;
  restore(db, previous, nowMs);
  return true;
}
/** Internal compensation for an unsuccessful save in separate Match storage.
 * With previous absent, only the newly created logical reservation is removed,
 * never an actual Match or pool. Pass the successful reserve/save receipt as
 * expectedSaved where available so an intervening operation cannot be undone. */
export function rollbackSaveInTransaction(
  db: DatabaseSync,
  previous: EncounterStorageRecord | undefined,
  encounterId: string,
  nowMs: number,
  expectedSaved?: EncounterStorageRecord,
): boolean {
  markDue(db, nowMs);
  const current = rawLoad(db, encounterId);
  if (
    !current ||
    current.state !== "saved" ||
    (expectedSaved && !sameRecord(current, expectedSaved))
  )
    return false;
  if (previous) {
    if (
      previous.state !== "active" ||
      !sameBinding(current, previous) ||
      (previous.matchId !== null && current.matchId !== previous.matchId)
    )
      return false;
    restore(db, previous, nowMs);
  } else {
    // An uncommitted standalone Constructed save is not an existing Sealed
    // reservation. Do not remove any Sealed/persisted preparation.
    if (current.mode !== "constructed") return false;
    db.prepare(
      "DELETE FROM encounter_storage_accounts WHERE encounter_id=?",
    ).run(encounterId);
    db.prepare(
      "DELETE FROM encounter_storage WHERE encounter_id=? AND state='saved'",
    ).run(encounterId);
  }
  return true;
}

/** Reservation service uses the same configured Account-SQLite. Supplying a
 * shared DatabaseSync does not transfer ownership and close() is a no-op.
 * Wrapper methods create one transaction; inside existing transactions use
 * the exported synchronous helpers, never a nested wrapper.
 */
export class EncounterStorage {
  private readonly db: DatabaseSync;
  private readonly ownsDb: boolean;
  constructor(
    options: { dbPath: string; backupDir?: string } | { db: DatabaseSync },
  ) {
    if ("db" in options) {
      this.db = options.db;
      this.ownsDb = false;
      ensureEncounterStorageSchema(this.db);
    } else {
      this.db = openSqliteAccountDatabase(options);
      this.ownsDb = true;
      try {
        runSqliteTransaction(this.db, () =>
          ensureEncounterStorageSchema(this.db),
        );
      } catch (error) {
        this.db.close();
        throw error;
      }
    }
  }
  close(): void {
    if (this.ownsDb) this.db.close();
  }
  reserve(input: EncounterReservationInput) {
    return runSqliteTransaction(this.db, () =>
      reserveEncounterInTransaction(this.db, input),
    );
  }
  save(input: EncounterReservationInput) {
    return runSqliteTransaction(this.db, () =>
      saveEncounterInTransaction(this.db, input),
    );
  }
  reserveTechnical(input: EncounterTechnicalInput) {
    return runSqliteTransaction(this.db, () =>
      reserveTechnicalEncounterInTransaction(this.db, input),
    );
  }
  adoptExisting(input: EncounterAdoptionInput) {
    return runSqliteTransaction(this.db, () =>
      adoptExistingEncounterInTransaction(this.db, input),
    );
  }
  adoptBoundLegacyMatch(
    encounterId: string,
    matchId: string,
    existingPersistedState: "active" | "saved",
    persistedStartedAtMs: number,
    exactExpiresAtMs: number | null,
    retentionKind: "technical" | "conscious",
    nowMs: number,
  ) {
    return runSqliteTransaction(this.db, () =>
      adoptBoundLegacyMatchInTransaction(
        this.db,
        encounterId,
        matchId,
        existingPersistedState,
        persistedStartedAtMs,
        exactExpiresAtMs,
        retentionKind,
        nowMs,
      ),
    );
  }
  markActive(encounterId: string, nowMs: number, matchId?: string) {
    return runSqliteTransaction(this.db, () =>
      markEncounterActiveInTransaction(this.db, encounterId, nowMs, matchId),
    );
  }
  reconcileActive(
    encounterId: string,
    matchId: string,
    resumedAtMs: number,
    nowMs: number,
  ) {
    return runSqliteTransaction(this.db, () =>
      reconcileActiveEncounterInTransaction(
        this.db,
        encounterId,
        matchId,
        resumedAtMs,
        nowMs,
      ),
    );
  }
  bindNextMatch(
    encounterId: string,
    expectedPreviousMatchId: string,
    nextMatchId: string,
    nowMs: number,
    options: { resumeSaved?: boolean; committedAtMs?: number } = {},
  ) {
    return runSqliteTransaction(this.db, () =>
      bindNextMatchInTransaction(
        this.db,
        encounterId,
        expectedPreviousMatchId,
        nextMatchId,
        nowMs,
        options,
      ),
    );
  }
  release(encounterId: string, nowMs: number) {
    return runSqliteTransaction(this.db, () =>
      releaseEncounterInTransaction(this.db, encounterId, nowMs),
    );
  }
  expire(nowMs: number) {
    return runSqliteTransaction(this.db, () =>
      expireEncounterStorageInTransaction(this.db, nowMs),
    );
  }
  finalizeExpired(encounterId: string, nowMs: number) {
    return runSqliteTransaction(this.db, () =>
      finalizeExpiredEncounterInTransaction(this.db, encounterId, nowMs),
    );
  }
  load(encounterId: string, nowMs: number) {
    return runSqliteTransaction(this.db, () =>
      loadEncounterInTransaction(this.db, encounterId, nowMs),
    );
  }
  list(accountId: string, nowMs: number) {
    return runSqliteTransaction(this.db, () =>
      listEncountersForAccountInTransaction(this.db, accountId, nowMs),
    );
  }
  listOpen(nowMs: number) {
    return runSqliteTransaction(this.db, () =>
      listOpenEncountersInTransaction(this.db, nowMs),
    );
  }
  rollbackActivation(
    previous: EncounterStorageRecord,
    nowMs: number,
    expectedMatchId?: string | null,
  ) {
    return runSqliteTransaction(this.db, () =>
      rollbackActivationInTransaction(
        this.db,
        previous,
        nowMs,
        expectedMatchId,
      ),
    );
  }
  rollbackSave(
    previous: EncounterStorageRecord | undefined,
    encounterId: string,
    nowMs: number,
    expectedSaved?: EncounterStorageRecord,
  ) {
    return runSqliteTransaction(this.db, () =>
      rollbackSaveInTransaction(
        this.db,
        previous,
        encounterId,
        nowMs,
        expectedSaved,
      ),
    );
  }
  count(accountId: string, nowMs: number, maxTotal = DEFAULT_ENCOUNTER_LIMIT) {
    return runSqliteTransaction(this.db, () =>
      countEncounterSlotsInTransaction(this.db, accountId, nowMs, maxTotal),
    );
  }
}
export { EncounterStorage as EncounterStorageService };
