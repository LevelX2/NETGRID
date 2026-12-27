import { randomBytes, randomInt, randomUUID, createHash, createHmac } from "node:crypto";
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
} from "@netgrid/decks";
import { isDeckIconId, type CorpAiVariant } from "@netgrid/shared";
import {
  openSqliteAccountDatabase,
  runSqliteStorageOperation,
  runSqliteTransaction,
} from "./storage-sqlite";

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
  | "sealed_start_already_created";
export class SealedSessionError extends Error {
  constructor(readonly code: SealedSessionErrorCode) {
    super(code);
    this.name = "SealedSessionError";
  }
}
const fail = (code: SealedSessionErrorCode): never => {
  throw new SealedSessionError(code);
};

// The configured account DB owns pre-match account data. S4 can reserve a
// common encounter against these stable session/participant keys before creation.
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
};
type RequestedSide = DeckSide | "random";
const snapshots = () =>
  createRuntimeCardsById() as DeckValidationContext["cardsById"];

export class SealedSessionService {
  private readonly db: DatabaseSync;
  private catalog?: ReturnType<typeof prepareSealedCatalog>;
  private cardsById?: DeckValidationContext["cardsById"];
  private currentPrintingKeys?: ReadonlySet<string>;
  constructor(options: { dbPath: string; backupDir?: string }) {
    this.db = openSqliteAccountDatabase(options);
    try {
      runSqliteTransaction(this.db, () => this.db.exec(SCHEMA));
    } catch (error) {
      this.db.close();
      throw error;
    }
  }
  close() {
    this.db.close();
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
  /** S2 supports the authenticated human plus a reserved Bot slot. The
   * future S4 admission calls a separate trusted account-binding path; no
   * caller-supplied account/participant identity or opponent pool is accepted. */
  create(
    owner: string,
    requestId: string,
    recipe: SealedRecipe,
    requestedSide: RequestedSide,
  ): SealedSessionView {
    if (
      typeof requestId !== "string" ||
      !/^[-_a-zA-Z0-9]{8,100}$/.test(requestId) ||
      !["corp", "runner", "random"].includes(requestedSide)
    )
      fail("sealed_request_invalid");
    if (!recipe || !Array.isArray(recipe.boosters))
      fail("sealed_request_invalid");
    // Include only defined recipe fields; ordering is not semantic.
    const normalized: SealedRecipe = {
      boosters: [...recipe.boosters]
        .sort((a, b) => a.setId.localeCompare(b.setId))
        .map(({ setId, revision, count }) => ({ setId, revision, count })),
      vital: recipe.vital
        ? { id: recipe.vital.id, revision: recipe.vital.revision }
        : null,
      rulesFormatId: recipe.rulesFormatId,
      rulesFormatRevision: recipe.rulesFormatRevision,
      sides: recipe.sides,
      corpParticipant: 0, // actual authority assigned server-side below
    };
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([normalized, requestedSide]))
      .digest("hex");
    return runSqliteTransaction(this.db, () => {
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
      const proposed = this.preview(recipe);
      if (proposed.status === "impossible") fail("sealed_request_invalid");
      const initialSide: DeckSide =
        requestedSide === "random"
          ? randomInt(2) === 0
            ? "corp"
            : "runner"
          : requestedSide;
      const sessionId = randomUUID();
      const resolved: SealedRecipe = {
        ...normalized,
        corpParticipant: initialSide === "corp" ? 0 : 1,
      };
      // S4 reservation must execute in this same transaction before this draw.
      const privateSeed = randomBytes(32).toString("hex");
      const production = generateSealedPools(this.prepared(), resolved, {
        sessionId,
        seed: privateSeed,
      });
      const createdAt = new Date().toISOString();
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
          createdAt,
          productionJson,
          productionHash,
          privateSeed,
        );
      const insert = this.db.prepare(
        "INSERT INTO sealed_participants VALUES (?,?,?,?,?)",
      );
      insert.run(sessionId, 0, owner, production.pools[0].poolId, "account");
      insert.run(sessionId, 1, null, production.pools[1].poolId, "bot");
      return this.view(this.owned(owner, sessionId));
    });
  }

  list(owner: string): SealedSessionSummary[] {
    return runSqliteStorageOperation(() =>
      (
        this.db
          .prepare(
            "SELECT s.session_id,s.initial_side,s.created_at,s.production_json,s.production_hash,p.slot,p.pool_id FROM sealed_sessions s JOIN sealed_participants p ON p.session_id=s.session_id WHERE p.account_id=? ORDER BY s.created_at DESC",
          )
          .all(owner) as SessionRow[]
      ).map((row) => this.summary(this.decodeOwned(row))),
    );
  }
  get(owner: string, sessionId: string): SealedSessionView {
    return runSqliteStorageOperation(() =>
      this.view(this.owned(owner, sessionId)),
    );
  }
  createDraft(
    owner: string,
    sessionId: string,
    input: SealedDraftInput,
  ): SealedSessionView {
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId),
        draftId = randomUUID(),
        now = new Date().toISOString();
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
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId),
        previous = this.draft(session, draftId);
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
        new Date().toISOString(),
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
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId);
      this.draft(session, draftId);
      if (this.registrations(session).some((r) => r.draft_id === draftId))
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
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId);
      const record = this.draft(session, draftId);
      if (
        !Number.isSafeInteger(expectedVersion) ||
        record.version !== expectedVersion
      )
        fail("sealed_version_conflict");
      const existing = this.registrations(session).find(
        (r) => r.side === record.deck.side,
      );
      if (existing) {
        if (
          existing.draft_id === draftId &&
          existing.draft_version === expectedVersion
        ) {
          this.validateRegistration(session, existing);
          return this.view(session);
        }
        fail("sealed_registration_locked");
      }
      const deck = record.deck;
      this.requireSide(session, deck.side);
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
      if (
        !snapshot.validation.ok ||
        !validateDeckSnapshot(snapshot, context).ok
      )
        fail("sealed_deck_invalid");
      this.db
        .prepare("INSERT INTO sealed_registrations VALUES (?,?,?,?,?,?,?)")
        .run(
          sessionId,
          session.participant,
          deck.side,
          session.production.pools[session.participant].poolId,
          draftId,
          expectedVersion,
          JSON.stringify(snapshot),
        );
      return this.view(session);
    });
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
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId);
      const rows = this.registrations(session);
      const required =
        session.production.pools[session.participant].diagnostics.requiredSides;
      const snapshots: Partial<Record<DeckSide, DeckSnapshot>> = {};
      for (const side of required) {
        const row = rows.find((r) => r.side === side);
        if (!row) fail("sealed_registration_invalid");
        snapshots[side] = this.validateRegistration(session, row!);
      }
      return {
        sessionId,
        participant: session.participant,
        initialSide: session.initialSide,
        recipe: session.production.recipe,
        matchCardPool: session.production.matchCardPool,
        generatorRevision: session.production.generatorRevision,
        catalogFingerprint: session.production.catalogFingerprint,
        registeredDecks: snapshots,
      };
    });
  }
  /** Server-side-only access for S3 Bot builder. No HTTP call exposes this.
   * The invoking service must already have authorized/provisioned admission. */
  botPoolForPreparation(owner: string, sessionId: string) {
    const session = this.owned(owner, sessionId);
    if (session.participant !== 0) fail("sealed_session_not_found");
    return structuredClone(session.production.pools[1]);
  }

  /** Only the two required snapshots. A reserved match ID survives a lost
   * response before or after actual creation; never rebuild a frozen bot deck. */
  prepareSoloStart(owner: string, sessionId: string, variant: CorpAiVariant) {
    const human = this.prepareForStart(owner, sessionId);
    if (human.recipe.sides !== "fixed" || human.participant !== 0)
      fail("sealed_request_invalid");
    const humanSnapshot = human.registeredDecks[human.initialSide];
    if (!humanSnapshot) fail("sealed_registration_invalid");
    const botSide: DeckSide = human.initialSide === "corp" ? "runner" : "corp";
    return runSqliteTransaction(this.db, () => {
      const session = this.owned(owner, sessionId);
      const pool = this.botPoolForPreparation(owner, sessionId);
      const botCards = ownSealedCards(session.production, 1);
      const context = this.context(session.production);
      const frozen = this.db.prepare(
        "SELECT side,pool_id,builder_version,snapshot_json,match_id,corp_variant FROM sealed_bot_registrations WHERE session_id=?",
      ).get(sessionId) as {side:DeckSide;pool_id:string;builder_version:string;snapshot_json:string;match_id:string;corp_variant:CorpAiVariant} | undefined;
      let snapshot: DeckSnapshot;
      let matchId: string;
      if (frozen) {
        if (frozen.side !== botSide || frozen.pool_id !== pool.poolId || !frozen.builder_version)
          fail("sealed_registration_invalid");
        snapshot = JSON.parse(frozen.snapshot_json) as DeckSnapshot;
        matchId = frozen.match_id;
        variant = frozen.corp_variant;
      } else {
        const seedRow = this.db.prepare("SELECT private_seed FROM sealed_sessions WHERE session_id=?").get(sessionId) as {private_seed:string};
        const seed = createHmac("sha256", Buffer.from(seedRow.private_seed, "hex"))
          .update(JSON.stringify(["sealed-deckbuild", SEALED_DECKBUILD_REVISION, sessionId, 1, botSide]))
          .digest("hex");
        const result = buildSealedBotDeck({
          pool:pool.possession, side:botSide, matchCardPool:human.matchCardPool,
          seed, sessionId, participant:1, buildId: `sealed-${sessionId}-bot-${botSide}`,
        });
        if (!result.ok) throw new SealedSessionError("sealed_bot_deck_unavailable");
        snapshot = createDeckSnapshot(result.deck, context, {
          snapshotId: randomUUID(),
          ...(context.profile.rulesBaselineIds[0] ? {rulesBaselineId:context.profile.rulesBaselineIds[0]} : {}),
        });
        matchId = "match_" + randomBytes(16).toString("hex");
      }
      const selected = new Set(snapshot.cards.map(c => c.cardId));
      const printingKeys = (this.currentPrintingKeys ??= new Set(listSealedCardFacts().map(card =>
        JSON.stringify([card.cardId,card.setId,card.printingId,card.side]))));
      if (snapshot.side !== botSide || snapshot.cardPoolVersion !== human.matchCardPool ||
          !snapshot.validation.ok || !validateDeckSnapshot(snapshot, context).ok ||
          botCards.some(c => selected.has(c.cardId) && !printingKeys.has(JSON.stringify([c.cardId,c.setId,c.printingId,c.side]))))
        fail(frozen ? "sealed_registration_invalid" : "sealed_bot_deck_unavailable");
      try {
        validateSealedOwnership(snapshot.cards, botSide, botCards);
      } catch {
        fail(frozen ? "sealed_registration_invalid" : "sealed_bot_deck_unavailable");
      }
      if (!frozen) this.db.prepare(
        "INSERT INTO sealed_bot_registrations VALUES (?,?,?,?,?,?,?)",
      ).run(sessionId,botSide,pool.poolId,SEALED_DECKBUILD_REVISION,JSON.stringify(snapshot),matchId,variant);
      return {
        sessionId, matchId, initialSide:human.initialSide, corpAiVariant:variant,
        recipe:human.recipe, matchCardPool:human.matchCardPool,
        runner:human.initialSide === "runner" ? humanSnapshot! : snapshot,
        corp:human.initialSide === "corp" ? humanSnapshot! : snapshot,
      };
    });
  }

  private decodeOwned(row: SessionRow): OwnedSession {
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
    return {
      production,
      participant: row.slot,
      initialSide:
        row.slot === 0
          ? row.initial_side
          : row.initial_side === "corp"
            ? "runner"
            : "corp",
      createdAt: row.created_at,
    };
  }
  private owned(owner: string, sessionId: string): OwnedSession {
    const row = this.db
      .prepare(
        "SELECT s.session_id,s.initial_side,s.created_at,s.production_json,s.production_hash,p.slot,p.pool_id FROM sealed_sessions s JOIN sealed_participants p ON p.session_id=s.session_id WHERE s.session_id=? AND p.account_id=? AND p.participant_kind='account'",
      )
      .get(sessionId, owner) as SessionRow | undefined;
    if (!row) fail("sealed_session_not_found");
    return this.decodeOwned(row!);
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
    const snapshot = JSON.parse(row.snapshot_json) as DeckSnapshot;
    this.requireSide(session, row.side);
    if (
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
  private summary(session: OwnedSession): SealedSessionSummary {
    const required =
      session.production.pools[session.participant].diagnostics.requiredSides;
    const registrations = this.registrations(session);
    return {
      sessionId: session.production.sessionId,
      createdAt: session.createdAt,
      initialSide: session.initialSide,
      status: required.every((side) =>
        registrations.some((r) => r.side === side),
      )
        ? "registered"
        : "building",
    };
  }
  private view(session: OwnedSession): SealedSessionView {
    const pool = session.production.pools[session.participant];
    const ids = new Set(pool.boosterIds);
    const registrations: SealedRegistrationView[] = this.registrations(
      session,
    ).map((r) => ({
      side: r.side,
      draftId: r.draft_id,
      draftVersion: r.draft_version,
    }));
    return {
      ...this.summary(session),
      recipe: session.production.recipe,
      participant: session.participant,
      poolId: pool.poolId,
      requiredSides: [...pool.diagnostics.requiredSides],
      matchCardPool: session.production.matchCardPool,
      boosterCards: session.production.boosters.filter((p) =>
        ids.has(p.packId),
      ),
      vitalPack: pool.vitalPack,
      possession: pool.possession,
      diagnostics: pool.diagnostics,
      drafts: this.drafts(session),
      registrations,
    };
  }
}
