import {
  randomBytes,
  randomInt,
  randomUUID,
  createHash,
  createHmac,
} from "node:crypto";
import { buildSealedBotDeck, SEALED_DECKBUILD_REVISION } from "@netgrid/ai";
import type { DatabaseSync } from "node:sqlite";
import { createRuntimeCardsById, listSealedCardFacts } from "@netgrid/catalog";
import {
  classicFormatProfile,
  createDeckSnapshot,
  evaluateSealedRecipe,
  generateSealedPools,
  isDeckTableLayout,
  ownSealedCards,
  prepareSealedCatalog,
  SealedOwnershipError,
  SealedValidationError,
  validateDeckSnapshot,
  validateEditableDeck,
  validateSealedOwnership,
  type DeckSide,
  type DeckSnapshot,
  type DeckValidationContext,
  type EditableDeck,
  type GeneratedSealedPools,
  type SealedDraftInput,
  type SealedDraftRecord,
  type SealedRecipe,
  type SealedSessionSummary,
  type SealedSessionView,
  type SealedRegistrationView,
  type SealedBuildSettings,
  type SealedBuildSettingsRequest,
  type SealedBuildAction,
  type SealedBuildView,
} from "@netgrid/decks";
import { isDeckIconId, type CorpAiVariant } from "@netgrid/shared";
import {
  DEFAULT_ENCOUNTER_RETENTION_DAYS,
  EncounterStorageService,
  ensureEncounterStorageSchema,
  acceptSealedInvitationInTransaction,
  reserveEncounterInTransaction,
  adoptExistingEncounterInTransaction,
  loadEncounterInTransaction,
  expireEncounterStorageInTransaction,
  releaseEncounterInTransaction,
  type EncounterStorageRecord,
} from "./encounter-storage";
import {
  openSqliteAccountDatabase,
  runSqliteStorageOperation,
  runSqliteTransaction,
} from "./storage-sqlite";

import {
  SEALED_BUILD_SCHEMA,
  LEGACY_SEALED_BUILD_SETTINGS,
  normalizeSealedBuildSettings,
  readBuildSettings,
  storeBuildSettings,
  newPhase,
  loadPhase,
  allPhases,
  savePhase,
  type BuildPhase,
} from "./sealed-build-phases";

export type SealedSessionErrorCode =
  | "sealed_session_not_found"
  | "sealed_request_invalid"
  | "sealed_request_conflict"
  | "sealed_draft_not_found"
  | "sealed_version_conflict"
  | "sealed_side_not_required"
  | "sealed_deck_invalid"
  | "sealed_registration_locked"
  | "sealed_registration_invalid"
  | "sealed_bot_deck_unavailable"
  | "sealed_start_already_created"
  | "sealed_pvp_not_ready"
  | "sealed_proposal_expired"
  | "sealed_build_not_started"
  | "sealed_build_expired"
  | "encounter_expired";
export class SealedSessionError extends Error {
  constructor(readonly code: SealedSessionErrorCode) {
    super(code);
    this.name = "SealedSessionError";
  }
}
const fail = (code: SealedSessionErrorCode): never => {
  throw new SealedSessionError(code);
};

// The configured account DB owns pre-match participant data and the common
// encounter reservation. Both commitments precede atomic pool production.
// No synthetic Match row or personal-library row is created.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS sealed_sessions (
 session_id TEXT PRIMARY KEY,
 owner_account_id TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
 request_id TEXT NOT NULL,
 request_fingerprint TEXT NOT NULL,
 initial_side TEXT NOT NULL CHECK(initial_side IN ('corp','runner')),
 created_at TEXT NOT NULL,
 production_json TEXT NOT NULL,
 production_hash TEXT NOT NULL,
 private_seed TEXT NOT NULL CHECK(length(private_seed)=64),
 UNIQUE(owner_account_id,request_id)
);
CREATE TABLE IF NOT EXISTS sealed_participants (
 session_id TEXT NOT NULL REFERENCES sealed_sessions(session_id) ON DELETE CASCADE,
 slot INTEGER NOT NULL CHECK(slot IN (0,1)),
 account_id TEXT REFERENCES accounts(account_id) ON DELETE CASCADE,
 pool_id TEXT NOT NULL,
 participant_kind TEXT NOT NULL CHECK(participant_kind IN ('account','bot')),
 PRIMARY KEY(session_id,slot),
 UNIQUE(session_id,account_id),
 CHECK((participant_kind='account' AND account_id IS NOT NULL) OR (participant_kind='bot' AND account_id IS NULL))
);
CREATE TABLE IF NOT EXISTS sealed_drafts (
 session_id TEXT NOT NULL,
 slot INTEGER NOT NULL,
 draft_id TEXT PRIMARY KEY,
 version INTEGER NOT NULL CHECK(version>0),
 deck_json TEXT NOT NULL,
 FOREIGN KEY(session_id,slot) REFERENCES sealed_participants(session_id,slot) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS sealed_bot_registrations (
 session_id TEXT PRIMARY KEY REFERENCES sealed_sessions(session_id) ON DELETE CASCADE,
 side TEXT NOT NULL CHECK(side IN ('corp','runner')),
 pool_id TEXT NOT NULL,
 builder_version TEXT NOT NULL,
 snapshot_json TEXT NOT NULL,
 match_id TEXT NOT NULL UNIQUE,
 corp_variant TEXT NOT NULL CHECK(corp_variant IN ('oldboy','maestro'))
);
CREATE TABLE IF NOT EXISTS sealed_bot_side_snapshots (
 session_id TEXT NOT NULL REFERENCES sealed_sessions(session_id) ON DELETE CASCADE,
 side TEXT NOT NULL CHECK(side IN ('corp','runner')),
 pool_id TEXT NOT NULL,
 builder_version TEXT NOT NULL,
 snapshot_json TEXT NOT NULL,
 PRIMARY KEY(session_id,side)
);
CREATE TABLE IF NOT EXISTS sealed_pvp_proposals (
 proposal_id TEXT PRIMARY KEY,
 owner_account_id TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
 request_id TEXT NOT NULL,
 request_fingerprint TEXT NOT NULL,
 recipe_json TEXT NOT NULL,
 requested_side TEXT NOT NULL CHECK(requested_side IN ('corp','runner','random')),
 created_at TEXT NOT NULL,
 expires_at_ms INTEGER NOT NULL,
 accepted_account_id TEXT REFERENCES accounts(account_id) ON DELETE CASCADE,
 accepted_at TEXT,
 UNIQUE(owner_account_id,request_id),
 CHECK((accepted_account_id IS NULL AND accepted_at IS NULL) OR
       (accepted_account_id IS NOT NULL AND accepted_at IS NOT NULL)),
 CHECK(owner_account_id != accepted_account_id)
);
CREATE TABLE IF NOT EXISTS sealed_pvp_starts (
 session_id TEXT PRIMARY KEY REFERENCES sealed_sessions(session_id) ON DELETE CASCADE,
 match_id TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS sealed_storage_meta (
 key TEXT PRIMARY KEY
);
CREATE TABLE IF NOT EXISTS sealed_registrations (
 session_id TEXT NOT NULL,
 slot INTEGER NOT NULL,
 side TEXT NOT NULL CHECK(side IN ('corp','runner')),
 pool_id TEXT NOT NULL,
 draft_id TEXT NOT NULL,
 draft_version INTEGER NOT NULL CHECK(draft_version>0),
 snapshot_json TEXT NOT NULL,
 PRIMARY KEY(session_id,slot,side),
 FOREIGN KEY(session_id,slot) REFERENCES sealed_participants(session_id,slot) ON DELETE CASCADE
);
`;

type SessionRow = {
  session_id: string;
  initial_side: DeckSide;
  created_at: string;
  production_json: string;
  production_hash: string;
  slot: 0 | 1;
  pool_id: string;
};
type DraftRow = { draft_id: string; version: number; deck_json: string };
type RegistrationRow = {
  side: DeckSide;
  pool_id: string;
  draft_id: string;
  draft_version: number;
  snapshot_json: string;
};
type OwnedSession = {
  production: GeneratedSealedPools;
  participant: 0 | 1;
  initialSide: DeckSide;
  createdAt: string;
  encounter: EncounterStorageRecord;
  invitationPending: boolean;
};
type RequestedSide = DeckSide | "random";
const snapshots = () =>
  createRuntimeCardsById() as DeckValidationContext["cardsById"];

const PROPOSAL_DAYS = 7;
const PROPOSAL_TTL_MS = PROPOSAL_DAYS * 86_400_000;
type ProposalRow = {
  request_id: string;
  proposal_id: string;
  owner_account_id: string;
  request_fingerprint: string;
  recipe_json: string;
  requested_side: RequestedSide;
  created_at: string;
  expires_at_ms: number;
  accepted_account_id: string | null;
  accepted_at: string | null;
};
export type SealedPvpProposalView = Readonly<{
  proposalId: string;
  invitationCode?: string;
  createdAt: string;
  expiresAt: string;
  serverTime: string;
  recipe: SealedRecipe;
  buildSettings?: SealedBuildSettings;
  initialSide: RequestedSide;
  role: "owner" | "invitee";
  status: "proposed" | "accepted";
}>;
type EncounterPolicy = {
  retentionDays: number;
  maxSavedSolo: number;
  maxTotal: number;
};
function normalizeRecipe(recipe: SealedRecipe): SealedRecipe {
  if (!recipe || !Array.isArray(recipe.boosters))
    fail("sealed_request_invalid");
  return {
    boosters: [...recipe.boosters]
      .sort((a, b) => a.setId.localeCompare(b.setId))
      .map(({ setId, revision, count }) => ({ setId, revision, count })),
    vital: recipe.vital
      ? { id: recipe.vital.id, revision: recipe.vital.revision }
      : null,
    rulesFormatId: recipe.rulesFormatId,
    rulesFormatRevision: recipe.rulesFormatRevision,
    sides: recipe.sides,
    corpParticipant: 0, // server resolves the actual seat once at allocation
  };
}
function requestFingerprint(
  recipe: SealedRecipe,
  side: RequestedSide,
  settings?: SealedBuildSettings,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify(settings ? [recipe, side, settings] : [recipe, side]),
    )
    .digest("hex");
}
function validRequest(requestId: string, side: RequestedSide) {
  if (
    typeof requestId !== "string" ||
    !/^[-_a-zA-Z0-9]{8,100}$/.test(requestId) ||
    !["corp", "runner", "random"].includes(side)
  )
    fail("sealed_request_invalid");
}

function buildSettingsFor(
  recipe: SealedRecipe,
  settings?: SealedBuildSettingsRequest,
  opponent: "solo" | "pvp" = "solo",
  side: RequestedSide = "random",
) {
  if (settings === undefined) return undefined;
  let normalized: SealedBuildSettings;
  try {
    normalized = normalizeSealedBuildSettings(settings);
  } catch {
    return fail("sealed_request_invalid");
  }
  if (
    (recipe.sides === "side-swap") !==
    (normalized.matchFormat === "two_game_side_swap")
  )
    fail("sealed_request_invalid");
  const play = normalized.play;
  if (
    play &&
    (opponent === "pvp"
      ? play.corpAiVariant !== undefined || play.aiTraceMode !== undefined
      : side === "corp" && recipe.sides === "fixed"
        ? play.corpAiVariant !== undefined
        : play.corpAiVariant === undefined)
  )
    fail("sealed_request_invalid");
  return normalized;
}
const opposite = (side: DeckSide): DeckSide =>
  side === "runner" ? "corp" : "runner";

export class SealedSessionService {
  private readonly db: DatabaseSync;
  private catalog?: ReturnType<typeof prepareSealedCatalog>;
  private cardsById?: DeckValidationContext["cardsById"];
  private currentPrintingKeys?: ReadonlySet<string>;
  readonly encounters: EncounterStorageService;
  private readonly nowMs: () => number;
  private policy: EncounterPolicy;
  constructor(options: {
    dbPath: string;
    backupDir?: string;
    nowMs?: () => number;
    retentionDays?: number;
    maxSavedSolo?: number;
    maxTotal?: number;
  }) {
    this.nowMs = options.nowMs ?? Date.now;
    this.policy = {
      retentionDays: DEFAULT_ENCOUNTER_RETENTION_DAYS,
      maxSavedSolo: 1,
      maxTotal: 5,
    };
    this.setEncounterPolicy({
      retentionDays: options.retentionDays ?? this.policy.retentionDays,
      maxSavedSolo: options.maxSavedSolo ?? this.policy.maxSavedSolo,
      maxTotal: options.maxTotal ?? this.policy.maxTotal,
    });
    this.db = openSqliteAccountDatabase(options);
    try {
      runSqliteTransaction(this.db, () => {
        this.db.exec(SCHEMA);
        this.db.exec(SEALED_BUILD_SCHEMA);
        ensureEncounterStorageSchema(this.db);
        this.adoptLegacySessions();
      });
      this.encounters = new EncounterStorageService({ db: this.db });
    } catch (error) {
      this.db.close();
      throw error;
    }
  }
  close() {
    this.encounters.close();
    this.db.close();
  }
  setEncounterPolicy(policy: {
    retentionDays: number;
    maxSavedSolo: number;
    maxTotal?: number;
  }) {
    const next = { ...this.policy, ...policy };
    if (
      !Number.isSafeInteger(next.retentionDays) ||
      next.retentionDays < 1 ||
      next.retentionDays > 3650 ||
      !Number.isSafeInteger(next.maxSavedSolo) ||
      next.maxSavedSolo < 1 ||
      next.maxSavedSolo > 100 ||
      !Number.isSafeInteger(next.maxTotal) ||
      next.maxTotal < 1 ||
      next.maxTotal > 100
    )
      throw new RangeError("Invalid encounter storage policy");
    this.policy = next;
  }
  private expire() {
    runSqliteTransaction(this.db, () =>
      expireEncounterStorageInTransaction(this.db, this.nowMs()),
    );
  }
  private adoptLegacySessions() {
    if (
      this.db
        .prepare(
          "SELECT 1 FROM sealed_storage_meta WHERE key='shared-encounters-v1'",
        )
        .get()
    )
      return;
    const rows = this.db
      .prepare(
        "SELECT s.session_id,s.created_at,b.match_id FROM sealed_sessions s LEFT JOIN sealed_bot_registrations b ON b.session_id=s.session_id",
      )
      .all() as {
      session_id: string;
      created_at: string;
      match_id: string | null;
    }[];
    const nowMs = this.nowMs();
    for (const row of rows) {
      if (loadEncounterInTransaction(this.db, row.session_id, nowMs)) continue;
      const accounts = this.accountParticipants(row.session_id);
      if (accounts.length !== 1 && accounts.length !== 2)
        fail("sealed_registration_invalid");
      adoptExistingEncounterInTransaction(this.db, {
        encounterId: row.session_id,
        mode: "sealed",
        kind: accounts.length === 2 ? "pvp" : "solo",
        accountIds: accounts.map((p) => p.account_id),
        state: "preparing",
        createdAtMs: Date.parse(row.created_at),
        nowMs,
        retentionDays: DEFAULT_ENCOUNTER_RETENTION_DAYS,
        ...(row.match_id ? { matchId: row.match_id } : {}),
      });
    }
    this.db
      .prepare(
        "INSERT INTO sealed_storage_meta VALUES ('shared-encounters-v1')",
      )
      .run();
  }
  private accountParticipants(sessionId: string) {
    return this.db
      .prepare(
        "SELECT slot,account_id FROM sealed_participants WHERE session_id=? AND participant_kind='account' ORDER BY slot",
      )
      .all(sessionId) as { slot: 0 | 1; account_id: string }[];
  }
  private prepared() {
    return (this.catalog ??= prepareSealedCatalog(listSealedCardFacts()));
  }
  private context(production: GeneratedSealedPools): DeckValidationContext {
    return {
      cardsById: (this.cardsById ??= snapshots()),
      profile: classicFormatProfile(production.recipe.rulesFormatId),
      matchCardPool: production.matchCardPool,
    };
  }

  preview(recipe: SealedRecipe) {
    return evaluateSealedRecipe(this.prepared(), recipe);
  }
  /** Solo: one account commits; quota is reserved before generation. */
  create(
    owner: string,
    requestId: string,
    recipe: SealedRecipe,
    requestedSide: RequestedSide,
    settings?: SealedBuildSettingsRequest,
  ): SealedSessionView {
    validRequest(requestId, requestedSide);
    const normalized = normalizeRecipe(recipe),
      buildSettings = buildSettingsFor(
        normalized,
        settings,
        "solo",
        requestedSide,
      ),
      fingerprint = requestFingerprint(
        normalized,
        requestedSide,
        buildSettings,
      );
    this.expire();
    return runSqliteTransaction(this.db, () => {
      this.requireActiveAccount(owner);
      if (
        this.db
          .prepare(
            "SELECT 1 FROM sealed_pvp_proposals WHERE owner_account_id=? AND request_id=?",
          )
          .get(owner, requestId)
      )
        fail("sealed_request_conflict");
      const previous = this.db
        .prepare(
          "SELECT session_id,request_fingerprint FROM sealed_sessions WHERE owner_account_id=? AND request_id=?",
        )
        .get(owner, requestId) as
        | { session_id: string; request_fingerprint: string }
        | undefined;
      if (previous) {
        if (previous.request_fingerprint !== fingerprint)
          fail("sealed_request_conflict");
        return this.view(this.owned(owner, previous.session_id));
      }
      const sessionId = randomUUID();
      this.allocate(
        sessionId,
        owner,
        { kind: "solo" },
        requestId,
        fingerprint,
        normalized,
        requestedSide,
        buildSettings,
      );
      return this.view(this.owned(owner, sessionId));
    });
  }

  /** Async hosts can build immediately. Only the owner occupies a place
   * until a second active account explicitly confirms the settings. */
  proposePvp(
    owner: string,
    requestId: string,
    recipe: SealedRecipe,
    requestedSide: RequestedSide,
    settings?: SealedBuildSettingsRequest,
  ): SealedPvpProposalView {
    validRequest(requestId, requestedSide);
    const normalized = normalizeRecipe(recipe),
      buildSettings = buildSettingsFor(
        normalized,
        settings,
        "pvp",
        requestedSide,
      ),
      fingerprint = requestFingerprint(
        normalized,
        requestedSide,
        buildSettings,
      );
    return runSqliteTransaction(this.db, () => {
      this.requireActiveAccount(owner);
      const old = this.db
        .prepare(
          "SELECT * FROM sealed_pvp_proposals WHERE owner_account_id=? AND request_id=?",
        )
        .get(owner, requestId) as ProposalRow | undefined;
      if (old) {
        if (old.request_fingerprint !== fingerprint)
          fail("sealed_request_conflict");
        this.requireProposalCurrent(old);
        return this.proposalView(old, owner);
      }
      if (
        this.db
          .prepare(
            "SELECT 1 FROM sealed_sessions WHERE owner_account_id=? AND request_id=?",
          )
          .get(owner, requestId)
      )
        fail("sealed_request_conflict");
      // Async invitations are validated by allocate in this transaction.
      if (
        buildSettings?.timing !== "async" &&
        this.preview(normalized).status === "impossible"
      )
        fail("sealed_request_invalid");
      const id = randomUUID(),
        now = this.nowMs();
      this.db
        .prepare(
          "INSERT INTO sealed_pvp_proposals (proposal_id,owner_account_id,request_id,request_fingerprint,recipe_json,requested_side,created_at,expires_at_ms) VALUES (?,?,?,?,?,?,?,?)",
        )
        .run(
          id,
          owner,
          requestId,
          fingerprint,
          JSON.stringify(normalized),
          requestedSide,
          new Date(now).toISOString(),
          now + PROPOSAL_TTL_MS,
        );
      if (buildSettings) storeBuildSettings(this.db, id, buildSettings);
      if (buildSettings?.timing === "async")
        this.allocate(
          id,
          owner,
          { kind: "invitation", createdAt: now },
          requestId,
          fingerprint,
          normalized,
          requestedSide,
          buildSettings,
        );
      return this.proposalView(this.proposal(id), owner);
    });
  }
  listPvpProposals(account: string): SealedPvpProposalView[] {
    return runSqliteStorageOperation(() => {
      this.requireActiveAccount(account);
      const now = this.nowMs();
      return (
        this.db
          .prepare(
            "SELECT * FROM sealed_pvp_proposals WHERE (owner_account_id=? OR accepted_account_id=?) AND (accepted_at IS NOT NULL OR expires_at_ms>?) ORDER BY created_at DESC",
          )
          .all(account, account, now) as ProposalRow[]
      ).map((row) => this.proposalView(row, account));
    });
  }
  getPvpProposal(
    account: string,
    invitationCode: string,
  ): SealedPvpProposalView {
    return runSqliteStorageOperation(() => {
      this.requireActiveAccount(account);
      const row = this.proposal(invitationCode);
      this.requireProposalCurrent(row);
      if (
        row.accepted_account_id &&
        account !== row.owner_account_id &&
        account !== row.accepted_account_id
      )
        fail("sealed_session_not_found");
      this.requireActiveAccount(row.owner_account_id);
      return this.proposalView(row, account);
    });
  }
  withdrawPvp(owner: string, id: string) {
    return runSqliteTransaction(this.db, () => {
      this.requireActiveAccount(owner);
      const row = this.proposal(id);
      if (row.owner_account_id !== owner) fail("sealed_session_not_found");
      if (row.accepted_at) fail("sealed_request_conflict");
      this.requireProposalCurrent(row);
      const session =
        readBuildSettings(this.db, id)?.timing === "async"
          ? this.owned(owner, id)
          : undefined;
      this.closeInvitation(id, owner);
      if (session) {
        const phase = loadPhase(this.db, id, "");
        if (!phase || !session.invitationPending)
          return fail("sealed_registration_invalid");
        phase.state = "cancelled";
        savePhase(this.db, id, phase);
        releaseEncounterInTransaction(this.db, id, this.nowMs());
      }
    });
  }
  private closeInvitation(id: string, owner: string) {
    const now = this.nowMs();
    const update = this.db
      .prepare(
        "UPDATE sealed_pvp_proposals SET expires_at_ms=? WHERE proposal_id=? AND owner_account_id=? AND accepted_at IS NULL AND expires_at_ms>?",
      )
      .run(now, id, owner, now);
    if (Number(update.changes) !== 1) fail("sealed_request_conflict");
  }
  acceptPvp(
    account: string,
    invitationCode: string,
    expectedRecipe: SealedRecipe,
    expectedInitialSide: RequestedSide,
    settings?: SealedBuildSettingsRequest,
  ): SealedSessionView {
    const normalized = normalizeRecipe(expectedRecipe),
      buildSettings = buildSettingsFor(
        normalized,
        settings,
        "pvp",
        expectedInitialSide,
      ),
      fingerprint = requestFingerprint(
        normalized,
        expectedInitialSide,
        buildSettings,
      );
    this.expire();
    return runSqliteTransaction(this.db, () => {
      this.requireActiveAccount(account);
      const row = this.proposal(invitationCode);
      if (row.owner_account_id === account) fail("sealed_request_invalid");
      this.requireActiveAccount(row.owner_account_id);
      if (row.accepted_account_id && row.accepted_account_id !== account)
        fail("sealed_session_not_found");
      const acceptedAt = this.nowMs();
      this.requireProposalCurrent(row, acceptedAt);
      if (row.request_fingerprint !== fingerprint)
        fail("sealed_request_conflict");
      if (row.accepted_account_id === account)
        return this.view(this.owned(account, row.proposal_id));
      if (buildSettings?.timing === "async") {
        const host = this.owned(row.owner_account_id, row.proposal_id);
        if (!host.invitationPending) fail("sealed_request_conflict");
        acceptSealedInvitationInTransaction(this.db, {
          encounterId: row.proposal_id,
          mode: "sealed",
          kind: "pvp",
          state: "preparing",
          accountIds: [row.owner_account_id, account],
          nowMs: acceptedAt,
          ...this.policy,
        });
        this.db
          .prepare("INSERT INTO sealed_participants VALUES (?,1,?,?,'account')")
          .run(row.proposal_id, account, host.production.pools[1].poolId);
      } else {
        this.allocate(
          row.proposal_id,
          row.owner_account_id,
          { kind: "pvp", guest: account },
          row.request_id,
          row.request_fingerprint,
          normalized,
          row.requested_side,
          buildSettings,
        );
      }
      const update = this.db
        .prepare(
          "UPDATE sealed_pvp_proposals SET accepted_account_id=?,accepted_at=? WHERE proposal_id=? AND accepted_account_id IS NULL",
        )
        .run(account, new Date(acceptedAt).toISOString(), row.proposal_id);
      if (Number(update.changes) !== 1) fail("sealed_request_conflict");
      return this.view(this.owned(account, row.proposal_id));
    });
  }
  private proposal(id: string): ProposalRow {
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))
      fail("sealed_session_not_found");
    const row = this.db
      .prepare("SELECT * FROM sealed_pvp_proposals WHERE proposal_id=?")
      .get(id) as ProposalRow | undefined;
    if (!row) fail("sealed_session_not_found");
    return row!;
  }
  private requireProposalCurrent(row: ProposalRow, now = this.nowMs()) {
    if (!row.accepted_at && now >= row.expires_at_ms)
      fail("sealed_proposal_expired");
  }
  private proposalView(
    row: ProposalRow,
    account: string,
  ): SealedPvpProposalView {
    const role = account === row.owner_account_id ? "owner" : "invitee";
    return {
      proposalId: row.proposal_id,
      ...(role === "owner" && !row.accepted_at
        ? { invitationCode: row.proposal_id }
        : {}),
      createdAt: row.created_at,
      expiresAt: new Date(row.expires_at_ms).toISOString(),
      serverTime: new Date(this.nowMs()).toISOString(),
      recipe: JSON.parse(row.recipe_json) as SealedRecipe,
      ...(readBuildSettings(this.db, row.proposal_id)
        ? { buildSettings: readBuildSettings(this.db, row.proposal_id)! }
        : {}),
      initialSide: row.requested_side,
      role,
      status: row.accepted_at ? "accepted" : "proposed",
    };
  }
  private requireActiveAccount(account: string) {
    if (
      !this.db
        .prepare(
          "SELECT 1 FROM accounts WHERE account_id=? AND status='active' AND deleted_at IS NULL",
        )
        .get(account)
    )
      fail("sealed_session_not_found");
  }
  /** Reservation and generation are atomic, including the unclaimed second pool. */
  private allocate(
    sessionId: string,
    owner: string,
    opponent:
      | { kind: "solo" }
      | { kind: "pvp"; guest: string }
      | { kind: "invitation"; createdAt: number },
    requestId: string,
    fingerprint: string,
    normalized: SealedRecipe,
    requestedSide: RequestedSide,
    buildSettings?: SealedBuildSettings,
  ) {
    if (this.preview(normalized).status === "impossible")
      fail("sealed_request_invalid");
    const now =
      opponent.kind === "invitation" ? opponent.createdAt : this.nowMs();
    const guest = opponent.kind === "pvp" ? opponent.guest : null;
    reserveEncounterInTransaction(this.db, {
      encounterId: sessionId,
      mode: "sealed",
      kind: opponent.kind === "solo" ? "solo" : "pvp",
      accountIds: guest ? [owner, guest] : [owner],
      state: "preparing",
      nowMs: now,
      ...this.policy,
      ...(opponent.kind === "invitation"
        ? {
            pendingSealedInvitation: true as const,
            retentionDays: PROPOSAL_DAYS,
          }
        : {}),
    });
    const initialSide: DeckSide =
      requestedSide === "random"
        ? randomInt(2) === 0
          ? "corp"
          : "runner"
        : requestedSide;
    const resolved: SealedRecipe = {
      ...normalized,
      corpParticipant: initialSide === "corp" ? 0 : 1,
    };
    const privateSeed = randomBytes(32).toString("hex");
    const production = generateSealedPools(this.prepared(), resolved, {
      sessionId,
      seed: privateSeed,
    });
    const productionJson = JSON.stringify(production);
    const productionHash = createHash("sha256")
      .update(productionJson)
      .digest("hex");
    this.db
      .prepare(
        "INSERT INTO sealed_sessions (session_id,owner_account_id,request_id,request_fingerprint,initial_side,created_at,production_json,production_hash,private_seed) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .run(
        sessionId,
        owner,
        requestId,
        fingerprint,
        initialSide,
        new Date(now).toISOString(),
        productionJson,
        productionHash,
        privateSeed,
      );
    const insert = this.db.prepare(
      "INSERT INTO sealed_participants VALUES (?,?,?,?,?)",
    );
    insert.run(sessionId, 0, owner, production.pools[0].poolId, "account");
    if (opponent.kind !== "invitation")
      insert.run(
        sessionId,
        1,
        guest,
        production.pools[1].poolId,
        guest ? "account" : "bot",
      );
    if (buildSettings) {
      if (!readBuildSettings(this.db, sessionId))
        storeBuildSettings(this.db, sessionId, buildSettings);
      savePhase(this.db, sessionId, newPhase("", buildSettings));
    }
  }

  list(owner: string): SealedSessionSummary[] {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      this.requireActiveAccount(owner);
      const rows = this.db
        .prepare(
          "SELECT s.session_id,s.initial_side,s.created_at,s.production_json,s.production_hash,p.slot,p.pool_id FROM sealed_sessions s JOIN sealed_participants p ON p.session_id=s.session_id WHERE p.account_id=? ORDER BY s.created_at DESC",
        )
        .all(owner) as SessionRow[];
      return rows.flatMap((row) => {
        const encounter = loadEncounterInTransaction(
          this.db,
          row.session_id,
          this.nowMs(),
        );
        if (
          !encounter ||
          encounter.state === "expired" ||
          encounter.state === "released"
        )
          return [];
        return [this.summary(this.decodeOwned(row, encounter))];
      });
    });
  }
  get(owner: string, sessionId: string): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () =>
      this.view(this.owned(owner, sessionId)),
    );
  }
  createDraft(
    owner: string,
    sessionId: string,
    input: SealedDraftInput,
  ): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId),
        draftId = randomUUID(),
        now = new Date(this.nowMs()).toISOString();
      this.requireBuilding(session);
      const deck = this.buildDraft(session, input, draftId, 1, now, now);
      this.db
        .prepare("INSERT INTO sealed_drafts VALUES (?,?,?,?,?)")
        .run(sessionId, session.participant, draftId, 1, JSON.stringify(deck));
      return this.view(session);
    });
  }
  updateDraft(
    owner: string,
    sessionId: string,
    draftId: string,
    expectedVersion: number,
    input: SealedDraftInput,
  ): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId),
        previous = this.draft(session, draftId);
      this.requireBuilding(session);
      if (
        !Number.isSafeInteger(expectedVersion) ||
        previous.version !== expectedVersion
      )
        fail("sealed_version_conflict");
      if (input?.side !== previous.deck.side) fail("sealed_request_invalid");
      const version = expectedVersion + 1;
      const deck = this.buildDraft(
        session,
        input,
        draftId,
        version,
        previous.deck.createdAt,
        new Date(this.nowMs()).toISOString(),
      );
      const updated = this.db
        .prepare(
          "UPDATE sealed_drafts SET version=?,deck_json=? WHERE session_id=? AND slot=? AND draft_id=? AND version=?",
        )
        .run(
          version,
          JSON.stringify(deck),
          sessionId,
          session.participant,
          draftId,
          expectedVersion,
        );
      if (Number(updated.changes) !== 1) fail("sealed_version_conflict");
      return this.view(session);
    });
  }
  deleteDraft(
    owner: string,
    sessionId: string,
    draftId: string,
  ): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId);
      this.requireBuilding(session);
      this.draft(session, draftId);
      if (
        this.phaseRegistrations(session, loadPhase(this.db, sessionId)).some(
          (r) => r.draft_id === draftId,
        )
      )
        fail("sealed_registration_locked");
      this.db
        .prepare(
          "DELETE FROM sealed_drafts WHERE session_id=? AND slot=? AND draft_id=?",
        )
        .run(sessionId, session.participant, draftId);
      return this.view(session);
    });
  }
  register(
    owner: string,
    sessionId: string,
    draftId: string,
    expectedVersion: number,
  ): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId);
      const phase = this.advanceBuild(session);
      const record = this.draft(session, draftId);
      if (
        !Number.isSafeInteger(expectedVersion) ||
        record.version !== expectedVersion
      )
        fail("sealed_version_conflict");
      if (phase?.state === "frozen") {
        const existing = this.phaseRegistrations(session, phase).find(
          (r) => r.side === record.deck.side,
        );
        if (
          existing?.draft_id === draftId &&
          existing.draft_version === expectedVersion
        ) {
          this.validateRegistration(session, existing);
          return this.view(session);
        }
      }
      this.requireBuilding(session);
      this.freezeDraft(session, record, phase);
      if (phase) {
        this.setSelection(phase, session.participant, record);
        this.completeIfReady(session, phase);
        savePhase(this.db, sessionId, phase);
      }
      return this.view(session);
    });
  }

  private freezeDraft(
    session: OwnedSession,
    record: SealedDraftRecord,
    phase?: BuildPhase,
  ) {
    const deck = record.deck;
    this.requireSide(session, deck.side);
    if (phase?.key && this.phaseSides(session, phase)[0] !== deck.side)
      fail("sealed_side_not_required");
    const existing = this.phaseRegistrations(session, phase).find(
      (r) => r.side === deck.side,
    );
    if (existing) {
      if (
        existing.draft_id === record.draftId &&
        existing.draft_version === record.version
      ) {
        this.validateRegistration(session, existing);
        return;
      }
      fail("sealed_registration_locked");
    }
    if (phase?.key) {
      const prior = this.latestRegistration(session, deck.side, phase.key);
      if (
        prior?.draft_id === record.draftId &&
        prior.draft_version === record.version
      ) {
        this.validateRegistration(session, prior);
        phase.slots[session.participant].registrations.push(prior);
        return;
      }
    }
    validateSealedOwnership(
      deck.cards,
      deck.side,
      ownSealedCards(session.production, session.participant),
    );
    const context = this.context(session.production);
    const snapshot = createDeckSnapshot(deck, context, {
      snapshotId: randomUUID(),
      ...(context.profile.rulesBaselineIds[0]
        ? { rulesBaselineId: context.profile.rulesBaselineIds[0] }
        : {}),
    });
    if (!snapshot.validation.ok || !validateDeckSnapshot(snapshot, context).ok)
      fail("sealed_deck_invalid");
    const row: RegistrationRow = {
      side: deck.side,
      pool_id: session.production.pools[session.participant].poolId,
      draft_id: record.draftId,
      draft_version: record.version,
      snapshot_json: JSON.stringify(snapshot),
    };
    if (phase?.key) phase.slots[session.participant].registrations.push(row);
    else
      this.db
        .prepare("INSERT INTO sealed_registrations VALUES (?,?,?,?,?,?,?)")
        .run(
          session.production.sessionId,
          session.participant,
          row.side,
          row.pool_id,
          row.draft_id,
          row.draft_version,
          row.snapshot_json,
        );
  }

  /** Trusted S3/S5 admission entry: read server-owned frozen registrations,
   * validate participant, required side, exact pool, current format and hash.
   * Do not substitute any client-supplied snapshot nor the latest editable deck.
   * S2 cannot start a game yet; this is the only future admission source. */
  registrationsForStart(
    owner: string,
    sessionId: string,
  ): Readonly<Partial<Record<DeckSide, DeckSnapshot>>> {
    return this.prepareForStart(owner, sessionId).registeredDecks;
  }
  prepareForStart(owner: string, sessionId: string) {
    this.expire();
    return runSqliteTransaction(this.db, () =>
      this.startRegistration(this.owned(owner, sessionId)),
    );
  }
  private startRegistration(session: OwnedSession) {
    const initial = loadPhase(this.db, session.production.sessionId, "");
    if (initial && this.advanceBuild(session, initial)?.state !== "frozen")
      fail("sealed_pvp_not_ready");
    const rows = this.registrations(session),
      snapshots: Partial<Record<DeckSide, DeckSnapshot>> = {};
    for (const side of session.production.pools[session.participant].diagnostics
      .requiredSides) {
      const row = rows.find((r) => r.side === side);
      if (!row) fail("sealed_registration_invalid");
      snapshots[side] = this.validateRegistration(session, row!);
    }
    return {
      sessionId: session.production.sessionId,
      participant: session.participant,
      initialSide: session.initialSide,
      recipe: session.production.recipe,
      matchCardPool: session.production.matchCardPool,
      generatorRevision: session.production.generatorRevision,
      catalogFingerprint: session.production.catalogFingerprint,
      registeredDecks: snapshots,
      buildSettings:
        readBuildSettings(this.db, session.production.sessionId) ??
        LEGACY_SEALED_BUILD_SETTINGS,
    };
  }
  /** Trusted HTTP/realtime admission only. Fresh live consent is enforced by
   * the caller, independently of persistent deck registration. */
  preparePvpStart(account: string, sessionId: string) {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const caller = this.owned(account, sessionId);
      if (caller.encounter.kind !== "pvp") fail("sealed_request_invalid");
      if (caller.invitationPending) fail("sealed_pvp_not_ready");
      const initial = loadPhase(this.db, sessionId, "");
      if (initial) this.advanceBuild(caller, initial);
      const accounts = this.accountParticipants(sessionId);
      if (
        accounts.length !== 2 ||
        accounts[0]?.slot !== 0 ||
        accounts[1]?.slot !== 1
      )
        fail("sealed_registration_invalid");
      const ownerAccountId = accounts[0]!.account_id,
        guestAccountId = accounts[1]!.account_id;
      const owner = this.owned(ownerAccountId, sessionId),
        guest = this.owned(guestAccountId, sessionId);
      if (!this.ready(owner) || !this.ready(guest))
        fail("sealed_pvp_not_ready");
      const first = this.startRegistration(owner),
        second = this.startRegistration(guest);
      if (
        first.recipe.sides === "side-swap" &&
        first.buildSettings.matchFormat !== "two_game_side_swap"
      )
        fail("sealed_request_invalid");
      const runner = (first.initialSide === "runner" ? first : second)
        .registeredDecks.runner;
      const corp = (first.initialSide === "corp" ? first : second)
        .registeredDecks.corp;
      if (!runner || !corp) fail("sealed_registration_invalid");
      let stored = this.db
        .prepare("SELECT match_id FROM sealed_pvp_starts WHERE session_id=?")
        .get(sessionId) as { match_id: string } | undefined;
      if (!stored) {
        stored = { match_id: "match_" + randomBytes(16).toString("hex") };
        this.db
          .prepare("INSERT INTO sealed_pvp_starts VALUES (?,?)")
          .run(sessionId, stored.match_id);
      }
      return {
        sessionId,
        matchId: stored.match_id,
        initialSide: owner.initialSide,
        participant: caller.participant,
        ownerAccountId,
        guestAccountId,
        recipe: caller.production.recipe,
        buildSettings: first.buildSettings,
        matchCardPool: caller.production.matchCardPool,
        participants: [
          {
            accountId: ownerAccountId,
            initialSide: first.initialSide,
            registeredDecks: first.registeredDecks,
          },
          {
            accountId: guestAccountId,
            initialSide: second.initialSide,
            registeredDecks: second.registeredDecks,
          },
        ] as const,
        runner: runner!,
        corp: corp!,
      };
    });
  }
  /** Server-side-only access for S3 Bot builder. No HTTP call exposes this.
   * The invoking service must already have authorized/provisioned admission. */
  botPoolForPreparation(owner: string, sessionId: string) {
    this.expire();
    return runSqliteTransaction(this.db, () =>
      this.botPool(this.owned(owner, sessionId)),
    );
  }
  private botPool(session: OwnedSession) {
    if (session.participant !== 0 || session.encounter.kind !== "solo")
      fail("sealed_session_not_found");
    return structuredClone(session.production.pools[1]);
  }

  private botSnapshotForSide(
    session: OwnedSession,
    side: DeckSide,
  ): DeckSnapshot {
    const pool = this.botPool(session),
      sessionId = session.production.sessionId;
    if (!pool.diagnostics.requiredSides.includes(side))
      return fail("sealed_side_not_required");
    const context = this.context(session.production),
      botCards = ownSealedCards(session.production, 1);
    const primary = this.db
      .prepare(
        "SELECT side,pool_id,builder_version,snapshot_json FROM sealed_bot_registrations WHERE session_id=? AND side=?",
      )
      .get(sessionId, side) as
      | {
          side: DeckSide;
          pool_id: string;
          builder_version: string;
          snapshot_json: string;
        }
      | undefined;
    const frozen =
      primary ??
      (this.db
        .prepare(
          "SELECT side,pool_id,builder_version,snapshot_json FROM sealed_bot_side_snapshots WHERE session_id=? AND side=?",
        )
        .get(sessionId, side) as typeof primary);
    let snapshot: DeckSnapshot;
    if (frozen) {
      if (
        frozen.side !== side ||
        frozen.pool_id !== pool.poolId ||
        !frozen.builder_version
      )
        return fail("sealed_registration_invalid");
      snapshot = JSON.parse(frozen.snapshot_json) as DeckSnapshot;
    } else {
      const row = this.db
        .prepare("SELECT private_seed FROM sealed_sessions WHERE session_id=?")
        .get(sessionId) as { private_seed: string };
      const seed = createHmac("sha256", Buffer.from(row.private_seed, "hex"))
        .update(
          JSON.stringify([
            "sealed-deckbuild",
            SEALED_DECKBUILD_REVISION,
            sessionId,
            1,
            side,
          ]),
        )
        .digest("hex");
      const result = buildSealedBotDeck({
        pool: pool.possession,
        side,
        matchCardPool: session.production.matchCardPool,
        seed,
        sessionId,
        participant: 1,
        buildId: `sealed-${sessionId}-bot-${side}`,
      });
      if (!result.ok) return fail("sealed_bot_deck_unavailable");
      snapshot = createDeckSnapshot(result.deck, context, {
        snapshotId: randomUUID(),
        ...(context.profile.rulesBaselineIds[0]
          ? { rulesBaselineId: context.profile.rulesBaselineIds[0] }
          : {}),
      });
    }
    const selected = new Set(snapshot.cards.map((c) => c.cardId));
    const printingKeys = (this.currentPrintingKeys ??= new Set(
      listSealedCardFacts().map((card) =>
        JSON.stringify([card.cardId, card.setId, card.printingId, card.side]),
      ),
    ));
    if (
      snapshot.side !== side ||
      snapshot.cardPoolVersion !== session.production.matchCardPool ||
      !snapshot.validation.ok ||
      !validateDeckSnapshot(snapshot, context).ok ||
      botCards.some(
        (c) =>
          selected.has(c.cardId) &&
          !printingKeys.has(
            JSON.stringify([c.cardId, c.setId, c.printingId, c.side]),
          ),
      )
    )
      return fail(
        frozen ? "sealed_registration_invalid" : "sealed_bot_deck_unavailable",
      );
    try {
      validateSealedOwnership(snapshot.cards, side, botCards);
    } catch {
      return fail(
        frozen ? "sealed_registration_invalid" : "sealed_bot_deck_unavailable",
      );
    }
    if (!frozen)
      this.db
        .prepare("INSERT INTO sealed_bot_side_snapshots VALUES (?,?,?,?,?)")
        .run(
          sessionId,
          side,
          pool.poolId,
          SEALED_DECKBUILD_REVISION,
          JSON.stringify(snapshot),
        );
    return snapshot;
  }
  /** Initial bot lists, including both sides for an agreed side-swap series,
   * are frozen atomically before admission. Retries reuse their original IDs. */
  prepareSoloStart(owner: string, sessionId: string, variant: CorpAiVariant) {
    const human = this.prepareForStart(owner, sessionId);
    if (human.buildSettings.play) {
      const chosen = human.buildSettings.play.corpAiVariant ?? "oldboy";
      if (variant !== chosen) fail("sealed_request_invalid");
    }
    if (
      human.participant !== 0 ||
      (human.recipe.sides !== "fixed" &&
        human.buildSettings.matchFormat !== "two_game_side_swap")
    )
      return fail("sealed_request_invalid");
    const humanSnapshot = human.registeredDecks[human.initialSide];
    if (!humanSnapshot) return fail("sealed_registration_invalid");
    const botSide = opposite(human.initialSide);
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId),
        pool = this.botPool(session);
      const frozen = this.db
        .prepare(
          "SELECT side,match_id,corp_variant FROM sealed_bot_registrations WHERE session_id=?",
        )
        .get(sessionId) as
        | { side: DeckSide; match_id: string; corp_variant: CorpAiVariant }
        | undefined;
      if (frozen && frozen.side !== botSide)
        return fail("sealed_registration_invalid");
      const snapshot = this.botSnapshotForSide(session, botSide);
      for (const side of pool.diagnostics.requiredSides)
        if (side !== botSide) this.botSnapshotForSide(session, side);
      const matchId =
        frozen?.match_id ?? "match_" + randomBytes(16).toString("hex");
      if (frozen) variant = frozen.corp_variant;
      else
        this.db
          .prepare(
            "INSERT INTO sealed_bot_registrations VALUES (?,?,?,?,?,?,?)",
          )
          .run(
            sessionId,
            botSide,
            pool.poolId,
            SEALED_DECKBUILD_REVISION,
            JSON.stringify(snapshot),
            matchId,
            variant,
          );
      return {
        sessionId,
        matchId,
        initialSide: human.initialSide,
        corpAiVariant: variant,
        recipe: human.recipe,
        buildSettings: human.buildSettings,
        matchCardPool: human.matchCardPool,
        runner: human.initialSide === "runner" ? humanSnapshot : snapshot,
        corp: human.initialSide === "corp" ? humanSnapshot : snapshot,
      };
    });
  }

  private decodeOwned(
    row: SessionRow,
    encounter: EncounterStorageRecord,
  ): OwnedSession {
    if (
      createHash("sha256").update(row.production_json).digest("hex") !==
      row.production_hash
    )
      fail("sealed_registration_invalid");
    const production = JSON.parse(row.production_json) as GeneratedSealedPools;
    if (
      production.sessionId !== row.session_id ||
      production.pools[row.slot]?.poolId !== row.pool_id ||
      production.pools[row.slot]?.participant !== row.slot
    )
      fail("sealed_registration_invalid");
    const invitationPending =
      encounter.kind === "pvp" && encounter.accountIds.length === 1;
    if (invitationPending) {
      const proposal = this.proposal(row.session_id);
      if (
        row.slot !== 0 ||
        encounter.state !== "preparing" ||
        encounter.matchId !== null ||
        proposal.owner_account_id !== encounter.accountIds[0] ||
        proposal.accepted_at ||
        proposal.expires_at_ms !== encounter.expiresAtMs ||
        readBuildSettings(this.db, row.session_id)?.timing !== "async"
      )
        fail("sealed_registration_invalid");
    }
    return {
      production,
      invitationPending,
      participant: row.slot,
      initialSide:
        row.slot === 0
          ? row.initial_side
          : row.initial_side === "corp"
            ? "runner"
            : "corp",
      createdAt: row.created_at,
      encounter,
    };
  }
  private owned(owner: string, sessionId: string): OwnedSession {
    const row = this.db
      .prepare(
        "SELECT s.session_id,s.initial_side,s.created_at,s.production_json,s.production_hash,p.slot,p.pool_id FROM sealed_sessions s JOIN sealed_participants p ON p.session_id=s.session_id WHERE s.session_id=? AND p.account_id=? AND p.participant_kind='account'",
      )
      .get(sessionId, owner) as SessionRow | undefined;
    if (!row) fail("sealed_session_not_found");
    this.requireActiveAccount(owner);
    const encounter = loadEncounterInTransaction(
      this.db,
      sessionId,
      this.nowMs(),
    );
    if (
      !encounter ||
      encounter.mode !== "sealed" ||
      !encounter.accountIds.includes(owner)
    )
      fail("sealed_registration_invalid");
    if (encounter!.state === "expired" || encounter!.state === "released")
      fail("encounter_expired");
    const participants = this.accountParticipants(sessionId);
    if (
      participants.length !== encounter!.accountIds.length ||
      participants.some((p) => !encounter!.accountIds.includes(p.account_id))
    )
      fail("sealed_registration_invalid");
    return this.decodeOwned(row!, encounter!);
  }
  private phaseSides(
    session: OwnedSession,
    phase: BuildPhase,
  ): readonly DeckSide[] {
    return phase.nextInitialSide
      ? [
          session.participant === 0
            ? phase.nextInitialSide
            : opposite(phase.nextInitialSide),
        ]
      : session.production.pools[session.participant].diagnostics.requiredSides;
  }
  private phaseRegistrations(
    session: OwnedSession,
    phase?: BuildPhase,
  ): RegistrationRow[] {
    return phase?.key
      ? phase.slots[session.participant].registrations
      : this.registrations(session);
  }
  private phaseSessions(session: OwnedSession): OwnedSession[] {
    return this.accountParticipants(session.production.sessionId).map(
      (row) => ({
        ...session,
        participant: row.slot as 0 | 1,
        initialSide:
          row.slot === session.participant
            ? session.initialSide
            : opposite(session.initialSide),
      }),
    );
  }
  private phaseReady(session: OwnedSession, phase: BuildPhase): boolean {
    if (
      phase.key &&
      !readBuildSettings(this.db, session.production.sessionId)?.deckChange
    )
      return true;
    const rows = this.phaseRegistrations(session, phase);
    return this.phaseSides(session, phase).every((side) => {
      const row = rows.find((r) => r.side === side);
      if (!row) return false;
      try {
        this.validateRegistration(session, row);
      } catch (error) {
        // This result is shared across both seats. Do not expose private
        // validation details from the other participant's registration.
        if (
          error instanceof SealedOwnershipError ||
          error instanceof SealedValidationError
        )
          return fail("sealed_registration_invalid");
        throw error;
      }
      return true;
    });
  }
  private completeIfReady(session: OwnedSession, phase: BuildPhase) {
    if (session.invitationPending) return;
    if (
      this.phaseSessions(session).every((other) =>
        this.phaseReady(other, phase),
      )
    ) {
      phase.state = "frozen";
    }
  }
  private setSelection(
    phase: BuildPhase,
    slot: 0 | 1,
    record: SealedDraftRecord,
  ) {
    const selections = phase.slots[slot].selected;
    phase.slots[slot].selected = [
      ...selections.filter((r) => r.side !== record.deck.side),
      {
        side: record.deck.side,
        draftId: record.draftId,
        draftVersion: record.version,
      },
    ];
  }
  private latestRegistration(
    session: OwnedSession,
    side: DeckSide,
    excludeKey: string,
  ): RegistrationRow | undefined {
    const phases = allPhases(this.db, session.production.sessionId);
    const index = phases.findIndex((p) => p.key === excludeKey);
    for (const phase of phases
      .slice(0, index < 0 ? phases.length : index)
      .reverse()) {
      if (!phase.key || phase.key === excludeKey || !phase.consumed) continue;
      const row = phase.slots[session.participant].registrations.find(
        (r) => r.side === side,
      );
      if (row) {
        this.validateRegistration(session, row);
        return row;
      }
    }
    const row = this.registrations(session).find((r) => r.side === side);
    if (row) this.validateRegistration(session, row);
    return row;
  }
  private advanceBuild(
    session: OwnedSession,
    provided?: BuildPhase,
  ): BuildPhase | undefined {
    const id = session.production.sessionId,
      phase = provided ?? loadPhase(this.db, id);
    if (
      !phase ||
      phase.state !== "building" ||
      phase.deadlineAt === undefined ||
      this.nowMs() < phase.deadlineAt
    )
      return phase;
    const settings = readBuildSettings(this.db, id)!;
    for (const human of this.phaseSessions(session)) {
      for (const side of this.phaseSides(human, phase)) {
        const current = this.phaseRegistrations(human, phase).find(
          (r) => r.side === side,
        );
        if (current) continue;
        const selection = phase.slots[human.participant].selected.find(
          (r) => r.side === side,
        );
        if (selection) {
          try {
            const draft = this.draft(human, selection.draftId);
            if (
              draft.version === selection.draftVersion &&
              draft.deck.side === side
            )
              this.freezeDraft(human, draft, phase);
          } catch (error) {
            if (
              !(error instanceof SealedSessionError) ||
              (error.code !== "sealed_draft_not_found" &&
                error.code !== "sealed_deck_invalid")
            )
              throw error;
          }
        }
        if (
          phase.key &&
          settings.allowFallback &&
          !this.phaseRegistrations(human, phase).some((r) => r.side === side)
        ) {
          const fallback = this.latestRegistration(human, side, phase.key);
          if (fallback)
            phase.slots[human.participant].registrations.push(fallback);
        }
      }
    }
    phase.state = "expired";
    this.completeIfReady(session, phase);
    savePhase(this.db, id, phase);
    return phase;
  }
  private phaseView(session: OwnedSession, phase: BuildPhase): SealedBuildView {
    const settings = readBuildSettings(this.db, session.production.sessionId)!;
    const own = phase.slots[session.participant],
      other = phase.slots[1 - session.participant]!;
    const pvp = session.encounter.kind === "pvp";
    const opponent = this.phaseSessions(session).find(
      (s) => s.participant !== session.participant,
    );
    return {
      settings,
      phase: phase.key ? "between" : "initial",
      state: phase.state,
      poolVisible:
        phase.state !== "cancelled" &&
        (!!phase.key ||
          settings.timing === "async" ||
          phase.startedAt !== undefined),
      ownReady: this.phaseReady(session, phase),
      ownStarted: own.begun,
      selectedDrafts: own.selected,
      ...(pvp
        ? {
            opponentReady: !!opponent && this.phaseReady(opponent, phase),
            opponentStarted: other.begun,
            ...(own.cancel === true ? { ownCancelRequested: true } : {}),
            ...(other.cancel === true ? { opponentCancelRequested: true } : {}),
          }
        : {}),
      ...(phase.startedAt !== undefined
        ? { startedAt: new Date(phase.startedAt).toISOString() }
        : {}),
      ...(phase.deadlineAt !== undefined
        ? { deadlineAt: new Date(phase.deadlineAt).toISOString() }
        : {}),
      ...(phase.key
        ? {
            previousMatchId: phase.key,
            nextSide: this.phaseSides(session, phase)[0],
            postponed: !!phase.postponed,
            postponeAgreed:
              phase.slots[0].postpone === true &&
              (!pvp || phase.slots[1].postpone === true),
            consumed: !!phase.consumed,
            cancelAgreed:
              phase.slots[0].cancel === true &&
              (!pvp || phase.slots[1].cancel === true),
          }
        : {}),
      ...(own.extension !== undefined
        ? { ownExtensionMinutes: own.extension }
        : {}),
      ...(pvp && other.extension !== undefined
        ? { opponentExtensionMinutes: other.extension }
        : {}),
    };
  }
  updateBuild(
    owner: string,
    id: string,
    input: SealedBuildAction,
  ): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, id);
      const phase = this.advanceBuild(session),
        settings = readBuildSettings(this.db, id);
      if (!phase || !settings || phase.consumed || phase.state === "cancelled")
        return fail("sealed_registration_locked");
      if (!phase.key && session.encounter.state !== "preparing")
        fail("sealed_registration_locked");
      if (
        !input ||
        typeof input !== "object" ||
        Object.keys(input).some(
          (k) =>
            ![
              "action",
              "draftId",
              "expectedVersion",
              "minutes",
              "side",
            ].includes(k),
        )
      )
        fail("sealed_request_invalid");
      const own = phase.slots[session.participant],
        pvp = session.encounter.kind === "pvp",
        everyone = (
          predicate: (slot: BuildPhase["slots"][number]) => boolean,
        ) => predicate(phase.slots[0]) && (!pvp || predicate(phase.slots[1]));
      if (input.action === "begin") {
        if (phase.state === "expired") fail("sealed_build_expired");
        if (pvp && phase.state === "waiting") fail("sealed_pvp_not_ready");
        own.begun = true;
        if (phase.state === "waiting" && everyone((slot) => slot.begun)) {
          phase.state = "building";
          phase.startedAt = this.nowMs();
          phase.deadlineAt =
            phase.startedAt +
            (phase.key ? settings.betweenMinutes : settings.initialMinutes) *
              60_000;
        }
      } else if (input.action === "select") {
        this.requireBuilding(session);
        if (typeof input.draftId !== "string")
          return fail("sealed_request_invalid");
        const draft = this.draft(session, input.draftId);
        if (input.expectedVersion !== draft.version)
          fail("sealed_version_conflict");
        if (!this.phaseSides(session, phase).includes(draft.deck.side))
          fail("sealed_side_not_required");
        if (
          this.phaseRegistrations(session, phase).some(
            (r) => r.side === draft.deck.side,
          )
        )
          fail("sealed_registration_locked");
        this.setSelection(phase, session.participant, draft);
      } else if (input.action === "unregister") {
        this.requireBuilding(session);
        if (input.side !== "corp" && input.side !== "runner")
          return fail("sealed_request_invalid");
        if (!this.phaseSides(session, phase).includes(input.side))
          fail("sealed_side_not_required");
        if (phase.key)
          own.registrations = own.registrations.filter(
            (r) => r.side !== input.side,
          );
        else
          this.db
            .prepare(
              "DELETE FROM sealed_registrations WHERE session_id=? AND slot=? AND side=?",
            )
            .run(id, session.participant, input.side);
        own.selected = own.selected.filter((r) => r.side !== input.side);
      } else if (input.action === "extend") {
        if (phase.state !== "expired") fail("sealed_registration_locked");
        if (
          input.minutes === undefined ||
          !(phase.key ? [5, 10, 15] : [15, 30, 45, 60, 90]).includes(
            input.minutes,
          )
        )
          return fail("sealed_request_invalid");
        own.extension = input.minutes;
        if (everyone((slot) => slot.extension === input.minutes)) {
          phase.state = "building";
          phase.startedAt = this.nowMs();
          phase.deadlineAt = phase.startedAt + input.minutes * 60_000;
          for (const slot of phase.slots) {
            delete slot.extension;
            delete slot.cancel;
            delete slot.postpone;
          }
        }
      } else if (input.action === "cancel") {
        if (!phase.key && phase.state === "frozen")
          fail("sealed_registration_locked");
        if (session.invitationPending) this.closeInvitation(id, owner);
        own.cancel = true;
        if (
          !phase.key &&
          (session.invitationPending ||
            everyone((slot) => slot.cancel === true))
        ) {
          phase.state = "cancelled";
          releaseEncounterInTransaction(this.db, id, this.nowMs());
        }
      } else if (input.action === "postpone") {
        if (!phase.key || phase.state === "expired")
          fail("sealed_registration_locked");
        own.postpone = true;
      } else fail("sealed_request_invalid");
      savePhase(this.db, id, phase);
      return this.view(session);
    });
  }
  /** HTTP calls only after confirming live, matching account consent for
   * the same waiting phase. The committed instant is shared and idempotent. */
  beginTogether(
    owner: string,
    id: string,
    expectedPreviousMatchId: string | null,
  ): SealedSessionView {
    this.expire();
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, id);
      const phase = this.advanceBuild(session),
        settings = readBuildSettings(this.db, id);
      if (!phase || !settings || phase.consumed || phase.state === "cancelled")
        return fail("sealed_registration_locked");
      if (phase.key !== (expectedPreviousMatchId ?? ""))
        fail("sealed_request_conflict");
      if (!phase.key && session.encounter.state !== "preparing")
        fail("sealed_registration_locked");
      if (phase.state === "expired") fail("sealed_build_expired");
      if (phase.state === "waiting") {
        phase.slots[0].begun = true;
        if (session.encounter.kind === "pvp") phase.slots[1].begun = true;
        phase.state = "building";
        phase.startedAt = this.nowMs();
        phase.deadlineAt =
          phase.startedAt +
          (phase.key ? settings.betweenMinutes : settings.initialMinutes) *
            60_000;
        savePhase(this.db, id, phase);
      }
      return this.view(session);
    });
  }
  /** Called by the native series owner after it has verified the completed
   * predecessor, next side, and absence of another admitted next game. */
  openNextRound(
    sessionId: string,
    previousMatchId: string,
    nextInitialSide: DeckSide,
  ): void {
    this.expire();
    runSqliteTransaction(this.db, () => {
      const settings = readBuildSettings(this.db, sessionId);
      if (
        !settings ||
        settings.matchFormat === "rules_match" ||
        !previousMatchId
      )
        fail("sealed_request_invalid");
      const existing = loadPhase(this.db, sessionId, previousMatchId);
      if (existing) {
        if (existing.nextInitialSide !== nextInitialSide)
          fail("sealed_request_conflict");
        return;
      }
      const account = this.accountParticipants(sessionId)[0];
      if (!account) return fail("sealed_session_not_found");
      const session = this.owned(account.account_id, sessionId);
      if (session.encounter.matchId !== previousMatchId)
        fail("sealed_request_conflict");
      const last = loadPhase(this.db, sessionId);
      if (last?.key && !last.consumed) fail("sealed_request_conflict");
      const phase = newPhase(previousMatchId, settings!, nextInitialSide);
      if (!settings!.deckChange) phase.state = "frozen";
      savePhase(this.db, sessionId, phase);
    });
  }
  confirmRoundPostponed(sessionId: string, previousMatchId: string): void {
    runSqliteTransaction(this.db, () => {
      const phase = loadPhase(this.db, sessionId, previousMatchId);
      const account = this.accountParticipants(sessionId)[0];
      if (!phase || !account || phase.consumed)
        return fail("sealed_registration_locked");
      if (phase.postponed) return;
      const session = this.owned(account.account_id, sessionId);
      if (
        !phase.slots[0].postpone ||
        (session.encounter.kind === "pvp" && !phase.slots[1].postpone)
      )
        fail("sealed_pvp_not_ready");
      // Native leader has already persisted the agreed postponement before
      // calling this; that agreement, not a later wall clock, is authority.
      phase.postponed = true;
      delete phase.deadlineAt;
      if (phase.state !== "frozen") phase.state = "building";
      savePhase(this.db, sessionId, phase);
    });
  }
  prepareNextRound(
    sessionId: string,
    previousMatchId: string,
    nextInitialSide: DeckSide,
  ) {
    this.openNextRound(sessionId, previousMatchId, nextInitialSide);
    return runSqliteTransaction(this.db, () => {
      const settings = readBuildSettings(this.db, sessionId)!;
      const account = this.accountParticipants(sessionId)[0];
      if (!account) return fail("sealed_session_not_found");
      const session = this.owned(account.account_id, sessionId);
      const phase = this.advanceBuild(
        session,
        loadPhase(this.db, sessionId, previousMatchId),
      );
      if (
        !phase ||
        phase.state !== "frozen" ||
        phase.nextInitialSide !== nextInitialSide
      )
        return fail("sealed_pvp_not_ready");
      const build = this.phaseView(session, phase);
      if (
        !phase.consumed &&
        (build.cancelAgreed || (build.postponeAgreed && !phase.postponed))
      )
        fail("sealed_registration_locked");
      {
        const pair: Partial<Record<DeckSide, DeckSnapshot>> = {};
        for (const participant of this.phaseSessions(session)) {
          const side = this.phaseSides(participant, phase)[0]!;
          const row = settings.deckChange
            ? this.phaseRegistrations(participant, phase).find(
                (r) => r.side === side,
              )
            : this.latestRegistration(participant, side, phase.key);
          if (!row) return fail("sealed_registration_invalid");
          pair[side] = this.validateRegistration(participant, row);
        }
        if (session.encounter.kind === "solo") {
          const side = opposite(nextInitialSide);
          pair[side] = this.botSnapshotForSide(session, side);
        }
        if (!pair.runner || !pair.corp)
          return fail("sealed_registration_invalid");
        const checked = { runner: pair.runner, corp: pair.corp };
        if (phase.frozenPair) {
          if (
            JSON.stringify(phase.frozenPair) !== JSON.stringify(checked) ||
            !phase.nextMatchId
          )
            fail("sealed_registration_invalid");
        } else {
          phase.frozenPair = checked;
          phase.nextMatchId = "match_" + randomBytes(16).toString("hex");
          savePhase(this.db, sessionId, phase);
        }
      }
      return {
        sessionId,
        matchId: phase.nextMatchId!,
        initialSide: nextInitialSide,
        ...phase.frozenPair,
        ...(session.encounter.kind === "pvp" ? { pvp: true as const } : {}),
      };
    });
  }
  /** Recovery only: a native predecessor linkage proves a previously
   * prepared admission; never allocate a round or mutate the expiry ledger. */
  recoverNextRound(
    sessionId: string,
    previousMatchId: string,
    nextInitialSide: DeckSide,
  ) {
    return runSqliteTransaction(this.db, () => {
      const phase = loadPhase(this.db, sessionId, previousMatchId);
      if (
        !phase?.frozenPair ||
        !phase.nextMatchId ||
        phase.nextInitialSide !== nextInitialSide ||
        phase.state !== "frozen"
      )
        return fail("sealed_registration_invalid");
      const accounts = this.accountParticipants(sessionId);
      if (accounts.length !== 1 && accounts.length !== 2)
        return fail("sealed_registration_invalid");
      return {
        sessionId,
        matchId: phase.nextMatchId,
        initialSide: nextInitialSide,
        ...phase.frozenPair,
        ...(accounts.length === 2 ? { pvp: true as const } : {}),
      };
    });
  }
  confirmNextRoundCreated(
    sessionId: string,
    previousMatchId: string,
    matchId: string,
  ): void {
    runSqliteTransaction(this.db, () => {
      const phase = loadPhase(this.db, sessionId, previousMatchId);
      if (!phase || phase.nextMatchId !== matchId || !phase.frozenPair)
        return fail("sealed_request_conflict");
      phase.consumed = true;
      savePhase(this.db, sessionId, phase);
    });
  }
  confirmRetryCreated(
    _sessionId: string,
    _previousMatchId: string,
    _matchId: string,
  ): void {
    // The common ledger and authoritative native series own the current match
    // pointer. No deckbuilding phase or replacement snapshot for a retry.
  }

  private requireBuilding(session: OwnedSession) {
    const phase = this.advanceBuild(session);
    if (!phase) {
      if (session.encounter.state !== "preparing")
        fail("sealed_registration_locked");
      return;
    }
    if (phase.state === "waiting") fail("sealed_build_not_started");
    if (phase.state === "expired") fail("sealed_build_expired");
    if (
      phase.state !== "building" ||
      phase.consumed ||
      (!phase.key && session.encounter.state !== "preparing") ||
      (phase.key &&
        !readBuildSettings(this.db, session.production.sessionId)?.deckChange)
    )
      fail("sealed_registration_locked");
  }
  private requireSide(session: OwnedSession, side: DeckSide) {
    if (
      !session.production.pools[
        session.participant
      ].diagnostics.requiredSides.includes(side)
    )
      fail("sealed_side_not_required");
  }
  private buildDraft(
    session: OwnedSession,
    input: SealedDraftInput,
    draftId: string,
    version: number,
    createdAt: string,
    updatedAt: string,
  ): EditableDeck {
    if (
      !input ||
      typeof input !== "object" ||
      typeof input.name !== "string" ||
      !input.name.trim() ||
      input.name.trim().length > 120 ||
      (input.side !== "corp" && input.side !== "runner") ||
      (input.iconId !== undefined && !isDeckIconId(input.iconId)) ||
      (input.notes !== undefined && typeof input.notes !== "string") ||
      (input.tableLayout !== undefined && !isDeckTableLayout(input.tableLayout))
    )
      fail("sealed_request_invalid");
    this.requireSide(session, input.side);
    const phase = loadPhase(this.db, session.production.sessionId);
    if (phase?.key && input.side !== this.phaseSides(session, phase)[0])
      fail("sealed_side_not_required");
    const own = ownSealedCards(session.production, session.participant);
    const cards = validateSealedOwnership(input.cards, input.side, own);
    const context = this.context(session.production);
    const profile = context.profile;
    // The table is a second presentation of the list, not a way to smuggle
    // extra copies or unowned titles. It may show only quantities in this deck.
    let tableLayout: EditableDeck["tableLayout"];
    if (input.tableLayout) {
      const quantities = new Map(cards.map((c) => [c.cardId, c.quantity]));
      const seen = new Map<number, number>();
      tableLayout = {
        schemaVersion: "deck-table-layout-v0.1",
        showPileNames: input.tableLayout.showPileNames,
        piles: input.tableLayout.piles.map((pile) => ({
          id: pile.id,
          order: pile.order,
          ...(pile.name !== undefined ? { name: pile.name.slice(0, 120) } : {}),
          ...(pile.sortMode !== undefined ? { sortMode: pile.sortMode } : {}),
          entries: pile.entries.map((entry) => {
            const quantity = (seen.get(entry.cardId) ?? 0) + entry.quantity;
            if (quantity > (quantities.get(entry.cardId) ?? 0))
              fail("sealed_request_invalid");
            seen.set(entry.cardId, quantity);
            return {
              cardId: entry.cardId,
              quantity: entry.quantity,
              order: entry.order,
            };
          }),
        })),
      };
    }
    const deck: EditableDeck = {
      deckId: draftId,
      deckVersion: String(version),
      name: input.name.trim(),
      side: input.side,
      identityCardId: input.side === "corp" ? 3 : 587,
      cardPoolSnapshotId: profile.cardPoolSnapshotId,
      cardPoolVersion: session.production.matchCardPool,
      formatProfileId: profile.profileId,
      ...(profile.version ? { formatProfileVersion: profile.version } : {}),
      cards,
      createdAt,
      updatedAt,
      ...(input.iconId !== undefined ? { iconId: input.iconId } : {}),
      ...(typeof input.notes === "string"
        ? { notes: input.notes.slice(0, 2000) }
        : {}),
      ...(tableLayout ? { tableLayout } : {}),
    };
    deck.validationStatus = validateEditableDeck(deck, context).ok
      ? "valid"
      : "invalid";
    return deck;
  }
  private drafts(session: OwnedSession): SealedDraftRecord[] {
    const rows = this.db
      .prepare(
        "SELECT draft_id,version,deck_json FROM sealed_drafts WHERE session_id=? AND slot=? ORDER BY draft_id",
      )
      .all(session.production.sessionId, session.participant) as DraftRow[];
    return rows.map((row) => ({
      draftId: row.draft_id,
      version: row.version,
      deck: JSON.parse(row.deck_json) as EditableDeck,
    }));
  }
  private draft(session: OwnedSession, draftId: string): SealedDraftRecord {
    const row = this.db
      .prepare(
        "SELECT draft_id,version,deck_json FROM sealed_drafts WHERE session_id=? AND slot=? AND draft_id=?",
      )
      .get(session.production.sessionId, session.participant, draftId) as
      | DraftRow
      | undefined;
    if (!row) fail("sealed_draft_not_found");
    const deck = JSON.parse(row!.deck_json) as EditableDeck;
    if (
      deck.deckId !== row!.draft_id ||
      deck.deckVersion !== String(row!.version)
    )
      fail("sealed_registration_invalid");
    return { draftId: row!.draft_id, version: row!.version, deck };
  }
  private registrations(session: OwnedSession): RegistrationRow[] {
    return this.db
      .prepare(
        "SELECT side,pool_id,draft_id,draft_version,snapshot_json FROM sealed_registrations WHERE session_id=? AND slot=? ORDER BY side",
      )
      .all(
        session.production.sessionId,
        session.participant,
      ) as RegistrationRow[];
  }
  private validateRegistration(
    session: OwnedSession,
    row: RegistrationRow,
  ): DeckSnapshot {
    let snapshot: DeckSnapshot;
    try {
      snapshot = JSON.parse(row.snapshot_json) as DeckSnapshot;
    } catch (error) {
      if (error instanceof SyntaxError)
        return fail("sealed_registration_invalid");
      throw error;
    }
    this.requireSide(session, row.side);
    if (
      !snapshot ||
      row.pool_id !== session.production.pools[session.participant].poolId ||
      snapshot.side !== row.side ||
      snapshot.sourceDeckId !== row.draft_id ||
      snapshot.deckVersion !== String(row.draft_version) ||
      snapshot.cardPoolVersion !== session.production.matchCardPool ||
      session.production.recipe.rulesFormatRevision !==
        snapshot.formatProfileVersion ||
      !validateDeckSnapshot(snapshot, this.context(session.production)).ok
    )
      fail("sealed_registration_invalid");
    const own = ownSealedCards(session.production, session.participant);
    validateSealedOwnership(snapshot.cards, row.side, own);
    const printingKeys = (this.currentPrintingKeys ??= new Set(
      listSealedCardFacts().map((card) =>
        JSON.stringify([card.cardId, card.setId, card.printingId, card.side]),
      ),
    ));
    const selected = new Set(snapshot.cards.map((card) => card.cardId));
    if (
      own.some(
        (card) =>
          selected.has(card.cardId) &&
          !printingKeys.has(
            JSON.stringify([
              card.cardId,
              card.setId,
              card.printingId,
              card.side,
            ]),
          ),
      )
    )
      fail("sealed_registration_invalid");
    return snapshot;
  }
  private ready(session: OwnedSession): boolean {
    const required =
      session.production.pools[session.participant].diagnostics.requiredSides;
    const rows = this.registrations(session);
    return required.every((side) => {
      const row = rows.find((r) => r.side === side);
      if (!row) return false;
      this.validateRegistration(session, row);
      return true;
    });
  }
  private summary(
    session: OwnedSession,
    phase = this.advanceBuild(session),
  ): SealedSessionSummary {
    const pvp = session.encounter.kind === "pvp";
    const build = phase ? this.phaseView(session, phase) : undefined;
    let opponentReady = false;
    // A phase already supplies both readiness flags. In particular, a cancelled
    // phase has released the encounter and must not reopen it for the peer.
    if (pvp && !build) {
      const other = this.accountParticipants(session.production.sessionId).find(
        (row) => row.slot !== session.participant,
      );
      if (!other) return fail("sealed_registration_invalid");
      try {
        opponentReady = this.ready(
          this.owned(other.account_id, session.production.sessionId),
        );
      } catch (error) {
        // An inactive peer cannot be ready. Keep their account status private.
        // Storage and registration failures must never look like pending work.
        if (
          error instanceof SealedOwnershipError ||
          error instanceof SealedValidationError
        )
          return fail("sealed_registration_invalid");
        if (!(error instanceof SealedSessionError)) throw error;
        if (error.code === "encounter_expired") throw error;
        if (error.code !== "sealed_session_not_found")
          return fail("sealed_registration_invalid");
      }
    }
    return {
      sessionId: session.production.sessionId,
      createdAt: session.createdAt,
      initialSide: session.initialSide,
      status: (build ? build.state === "frozen" : this.ready(session))
        ? "registered"
        : "building",
      ...(build ? { build } : {}),
      serverTime: new Date(this.nowMs()).toISOString(),
      ...(session.encounter.matchId
        ? { matchId: session.encounter.matchId }
        : {}),
      ...(session.encounter.expiresAtMs !== null
        ? { expiresAt: new Date(session.encounter.expiresAtMs).toISOString() }
        : {}),
      ...(session.invitationPending && build?.state !== "cancelled"
        ? { invitationPending: true as const }
        : {}),
      ...(pvp
        ? { pvp: true, opponentReady: build?.opponentReady ?? opponentReady }
        : {}),
    };
  }
  private view(session: OwnedSession): SealedSessionView {
    const phase = this.advanceBuild(session);
    const summary = this.summary(session, phase);
    const visible = !summary.build || summary.build.poolVisible;
    const pool = session.production.pools[session.participant];
    const ids = new Set(pool.boosterIds);
    const registrations: SealedRegistrationView[] = this.phaseRegistrations(
      session,
      phase,
    ).map((r) => ({
      side: r.side,
      draftId: r.draft_id,
      draftVersion: r.draft_version,
    }));
    return {
      ...summary,
      recipe: session.production.recipe,
      participant: session.participant,
      poolId: visible ? pool.poolId : "",
      requiredSides: phase?.key
        ? this.phaseSides(session, phase)
        : [...pool.diagnostics.requiredSides],
      matchCardPool: session.production.matchCardPool,
      boosterCards: visible
        ? session.production.boosters.filter((p) => ids.has(p.packId))
        : [],
      vitalPack: visible ? pool.vitalPack : null,
      possession: visible ? pool.possession : [],
      diagnostics: visible
        ? pool.diagnostics
        : {
            corpCards: 0,
            runnerCards: 0,
            agendaPoints: 0,
            requiredSides: pool.diagnostics.requiredSides,
            missingRequiredDeck: false,
            reviewedBreakerCopies: { wall: 0, "code-gate": 0, sentry: 0 },
          },
      drafts: visible ? this.drafts(session) : [],
      registrations: visible ? registrations : [],
    };
  }
}
