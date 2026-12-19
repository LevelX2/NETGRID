import type { DeckPerformanceResponse, Side } from "@netgrid/shared";
import { DatabaseSync } from "node:sqlite";
import { statSync } from "node:fs";
import {
  performanceListHash,
  isStandardDeckId,
} from "@netgrid/ai/deck-performance";
import { privateId } from "@netgrid/ai/deck-performance-transfer";
import { deckProfiles } from "@netgrid/ai/deck-performance-local";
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
      portableId: version ? id : privateId(id),
      ...(version ? { version } : {}),
    };
    // Only the aggregate and display context cross the API boundary.
    const profiles = deckProfiles(db, { selection }).map((p) => ({
      version: p.version,
      revision: p.revision.slice(0, 10),
      format: p.format,
      target: p.target,
      controller: p.controller,
      difficulty: p.difficulty,
      opponentController: p.opponent_controller,
      opponentDifficulty: p.opponent_difficulty,
      games: p.games,
      opponents: p.opponents,
      economy: p.economy,
      throughput: p.throughput,
      tempo: p.tempo,
      flow: p.flow,
      effectiveness: p.effectiveness,
      missingEconomy: p.missingEconomy,
      missingFlow: p.missingFlow,
      neverStarted: p.neverStarted,
    }));
    return { profiles };
  } finally {
    db.close();
  }
}
