import {
  DEFAULT_SEALED_RECIPE,
  SEALED_BOOSTER_PROFILES,
  type SealedRecipe,
  type SealedSetId,
  type SealedSessionView,
  type SealedDraftInput,
  type VitalCardProfile,
  type EditableDeck as ServerEditableDeck,
} from "@netgrid/decks";
import { SEALED_PENDING_REQUEST_STORAGE_KEY } from "../../lib/storage-keys";
import type { EditableDeck } from "../decks/deck-table-model";

export type SealedProducts = Partial<Record<SealedSetId, number>>;
export type SealedVitalSelection = VitalCardProfile["id"] | "none";
export function sealedBoosterTotal(products: SealedProducts) {
  return SEALED_BOOSTER_PROFILES.reduce(
    (total, profile) =>
      total + (products[profile.setId] ?? 0) * profile.cardsPerPack,
    0,
  );
}
export function sealedRecipeForSetup(
  products: SealedProducts,
  vital: SealedVitalSelection,
  side: "corp" | "runner" | "random",
  swap: boolean,
): SealedRecipe {
  return {
    ...DEFAULT_SEALED_RECIPE,
    boosters: SEALED_BOOSTER_PROFILES.flatMap((profile) => {
      const count = products[profile.setId] ?? 0;
      return count
        ? [{ setId: profile.setId, revision: profile.revision, count }]
        : [];
    }),
    vital: vital === "none" ? null : { id: vital, revision: "v1" },
    sides: swap ? "side-swap" : "fixed",
    // The server replaces this provisional side for a random start on admission.
    corpParticipant: side === "runner" ? 1 : 0,
  };
}
export type SealedCardOrigin = {
  quantity: number;
  booster: number;
  vital: number;
};
export function sealedCardOrigins(
  view: Pick<SealedSessionView, "possession" | "boosterCards" | "vitalPack">,
) {
  const result: Record<number, SealedCardOrigin> = {};
  for (const card of view.possession)
    result[card.cardId] = { quantity: card.quantity, booster: 0, vital: 0 };
  for (const pack of view.boosterCards)
    for (const card of pack.cards) {
      const entry = result[card.cardId];
      if (entry) entry.booster++;
    }
  for (const { card } of view.vitalPack?.cards ?? []) {
    const entry = result[card.cardId];
    if (entry) entry.vital++;
  }
  return result;
}
export function deckFitsSealedPool(
  deck: Pick<EditableDeck, "cards" | "side">,
  pool: Readonly<Record<number, SealedCardOrigin>>,
  allowedSides: readonly ("corp" | "runner")[],
  cardSides: Readonly<Record<string, { side: string }>>,
) {
  if (!allowedSides.includes(deck.side)) return false;
  const totals = new Map<number, number>();
  for (const card of deck.cards) {
    if (
      !Number.isSafeInteger(card.quantity) ||
      card.quantity <= 0 ||
      cardSides[card.cardId]?.side !== deck.side
    )
      return false;
    const total = (totals.get(card.cardId) ?? 0) + card.quantity;
    if (total > (pool[card.cardId]?.quantity ?? 0)) return false;
    totals.set(card.cardId, total);
  }
  return true;
}
export function sealedDraftInput(deck: ServerEditableDeck): SealedDraftInput {
  return {
    name: deck.name,
    side: deck.side,
    cards: deck.cards,
    ...(deck.notes === undefined ? {} : { notes: deck.notes }),
    ...(deck.iconId === undefined ? {} : { iconId: deck.iconId }),
    ...(deck.tableLayout === undefined
      ? {}
      : { tableLayout: deck.tableLayout }),
  };
}

/** The normal visual editor interprets a missing pile-sort mode as free. */
export function sealedEditorDeck(deck: ServerEditableDeck): EditableDeck {
  const { tableLayout, ...rest } = deck;
  return {
    ...rest,
    ...(tableLayout
      ? {
          tableLayout: {
            ...tableLayout,
            piles: tableLayout.piles.map((pile) => ({
              ...pile,
              sortMode: pile.sortMode ?? "free",
            })),
          },
        }
      : {}),
  };
}

/** Durable idempotency across a lost response/reload; only request IDs and the
 * already agreed public recipe key are persisted, never a seed or pool. */
export function sealedPendingRequestKey(
  accountId: string,
  recipeKey: string,
): string {
  return `${SEALED_PENDING_REQUEST_STORAGE_KEY}:${encodeURIComponent(accountId)}:${encodeURIComponent(recipeKey)}`;
}
export function readOrCreateSealedRequest(
  storage: Pick<Storage, "getItem" | "setItem">,
  key: string,
  createId: () => string,
): string {
  const previous = storage.getItem(key);
  if (previous) return previous;
  const id = createId();
  storage.setItem(key, id);
  return id;
}
export function confirmSealedRequest(
  storage: Pick<Storage, "getItem" | "removeItem">,
  key: string,
  id: string,
): void {
  if (storage.getItem(key) === id) storage.removeItem(key);
}
