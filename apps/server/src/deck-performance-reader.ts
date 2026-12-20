import type {
  DeckPerformanceResponse,
  MatchDeckPerformanceResponse,
  Side,
} from "@netgrid/shared";
import { DatabaseSync } from "node:sqlite";
import { statSync } from "node:fs";
import {
  performanceListHash,
  isStandardDeckId,
} from "@netgrid/ai/deck-performance";
import {
  deckSummaries,
  matchDeckComparisonProfiles,
  performanceFingerprint,
  privateId,
} from "@netgrid/ai/deck-performance-local";
import { AccountDeckError, type AccountDeckService } from "./account-decks";

type List = {
  side: Side;
  identityCardId: number;
  cards: { cardId: number; quantity: number }[];
};
type Lookup = { id: string; list: List; version?: string };

// An account deck is bound to the authenticated owner. File decks only exist in
// local mode. Never allow a file ID to select an account or a portable private ID.
export async function resolvePerformanceDeck(
  body: Record<string, unknown>,
  decks: AccountDeckService,
  local: boolean,
  owner?: string,
): Promise<Lookup> {
  const { source, deckId, side, identityCardId, cards } = body;
  const invalid = () => new AccountDeckError("account_deck_input_invalid");
  if (typeof deckId !== "string" || !deckId.trim() || deckId.length > 256)
    throw invalid();
  if (source === "standard") {
    const deck = decks.getStandard(deckId);
    if (body.version !== deck.version) throw invalid();
    return { id: deckId, list: deck, version: deck.version };
  }
  if (source === "account" && owner) {
    const record = await decks.get(owner, deckId);
    if (record.deck.deckVersion !== body.version)
      throw new AccountDeckError("account_deck_version_conflict");
    return { id: record.cloudDeckId, list: record.deck };
  }
  if (
    source !== "local" ||
    !local ||
    /^(cloud_deck_|private-)/.test(deckId) ||
    isStandardDeckId(deckId, "runner") ||
    isStandardDeckId(deckId, "corp") ||
    (side !== "runner" && side !== "corp") ||
    typeof identityCardId !== "number" ||
    !Number.isSafeInteger(identityCardId) ||
    !Array.isArray(cards) ||
    cards.length > 1000
  )
    throw invalid();

  const entries = cards.map((c) => {
    if (
      !c ||
      !Number.isSafeInteger(c.cardId) ||
      !Number.isSafeInteger(c.quantity) ||
      c.quantity < 1
    )
      throw invalid();
    return { cardId: c.cardId as number, quantity: c.quantity as number };
  });
  return { id: deckId, list: { side, identityCardId, cards: entries } };
}

export function readDeckPerformance(
  path: string,
  lookup: Lookup,
): DeckPerformanceResponse {
  // Bound expansion before constructing the sorted list, even for saved drafts.
  const copies = lookup.list.cards.reduce((sum, c) => sum + c.quantity, 0);
  if (!Number.isSafeInteger(copies) || copies > 1000)
    throw new AccountDeckError("account_deck_input_invalid");
  if (!statSync(path, { throwIfNoEntry: false })) return { profiles: [] };
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_games'",
        )
        .get()
    )
      return { profiles: [] };
    const { list, id, version } = lookup;
    const selection = {
      id,
      side: list.side,
      listHash: performanceListHash(list),
      ...(version ? { version } : {}),
    };
    return { profiles: deckSummaries(db, selection) };
  } finally {
    db.close();
  }
}

export type MatchDeckPerformanceBinding = {
  controller: "human" | "ai";
  game?: {
    matchId: string;
    seed: string;
    finalHash: string;
    status: "finished" | "interrupted";
    side: Side;
    id: string;
    listHash: string;
    version: string;
    snapshot: string;
    deckHash: string;
  };
};

export function readMatchDeckPerformance(
  path: string,
  { game, controller }: MatchDeckPerformanceBinding,
): MatchDeckPerformanceResponse {
  const missing: MatchDeckPerformanceResponse = {
    controller,
    measurement: "missing",
    current: null,
    profiles: [],
  };
  if (!game || !statSync(path, { throwIfNoEntry: false })) return missing;
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    // A single SQLite read snapshot keeps the sample set and the current
    // observation consistent across concurrent saves/imports in WAL mode.
    db.exec("BEGIN");
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_games'",
        )
        .get()
    )
      return missing;
    const profiles = db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_members'",
      )
      .get()
      ? matchDeckComparisonProfiles(db, game, game.matchId)
      : [];
    const select = db.prepare(`
      SELECT metrics->? AS metrics, result->>'$.version' AS version
      FROM deck_performance_games
      WHERE result->>'$.matchId'=? AND result->>'$.finalHash'=?
        AND result->>'$.seed'=? AND result->>'$.status'=? AND source=?
        AND result->>'$.version' IN (2,3)
        AND players->?->>'$.deckId'=? AND players->?->>'$.listHash'=?
        AND players->?->>'$.deckVersion'=? AND players->?->>'$.controller'=?
        AND players->?->>'$.hash'=? AND players->?->>'$.snapshot'=?
      ORDER BY result->>'$.version' DESC, recorded_at, id
      LIMIT 1
    `);
    const get = (portable: boolean) => {
      const represent = (s: string) =>
        portable ? performanceFingerprint(s) : s;
      const official =
        isStandardDeckId(game.id, game.side) &&
        game.version !== `list-${game.listHash}`;
      const id = portable && !official ? privateId(game.id) : game.id;
      const version =
        portable && !/^\d+(?:\.\d+){0,3}$/.test(game.version)
          ? `list-${game.listHash}`
          : game.version;
      const side = `$.${game.side}`;
      return select.get(
        side,
        represent(game.matchId),
        game.finalHash,
        represent(game.seed),
        game.status,
        portable ? "vps" : "match",
        side,
        id,
        side,
        game.listHash,
        side,
        version,
        side,
        controller,
        side,
        represent(game.deckHash),
        side,
        represent(game.snapshot),
      );
    };
    const native = get(false);
    const portable = get(true);
    const row =
      Number(portable?.version ?? 0) > Number(native?.version ?? 0)
        ? portable
        : (native ?? portable);
    if (!row || typeof row.metrics !== "string")
      return { ...missing, profiles };
    const raw = JSON.parse(row.metrics) as Record<string, unknown>;
    const read = (key: string) => {
      const value = raw[key];
      if (
        value === null ||
        (typeof value === "number" && Number.isFinite(value))
      )
        return value;
      throw Error("performance_metric_invalid");
    };
    return {
      controller,
      measurement: "ready",
      current: {
        economy: read("economy"),
        throughput: read("throughput"),
        tempo: read("tempo"),
        flow: read("flow"),
        effectiveness: read("effectiveness"),
      },
      profiles,
    };
  } finally {
    db.close();
  }
}
