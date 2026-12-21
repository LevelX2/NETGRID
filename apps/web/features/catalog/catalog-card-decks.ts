import type { AppLocale } from "../../i18n/locale";
import { standardDeckName } from "../../i18n/standard-deck-names";
import type { CardDefinitionId } from "@netgrid/shared";
import type { EditableDeck } from "../decks/deck-table-model";
import type { StandardDeck } from "../account/account-deck-client";

export type CatalogUsageDeck = {
  id: string;
  name: string;
  kind: "own" | "standard";
  identityCardId: CardDefinitionId;
  cards: ReadonlyArray<{ cardId: CardDefinitionId; quantity: number }>;
};
export type CatalogCardDeckUsage = {
  id: string;
  name: string;
  kind: CatalogUsageDeck["kind"];
  quantity: number;
};

export function catalogDeckLibrary(
  own: readonly EditableDeck[],
  standard: readonly StandardDeck[],
  locale: AppLocale,
): CatalogUsageDeck[] {
  return [
    ...standard.map((deck) => ({
      id: deck.standardDeckId,
      name: standardDeckName(deck.standardDeckId, locale),
      kind: "standard" as const,
      identityCardId: deck.identityCardId,
      cards: deck.cards,
    })),
    ...own.map((deck) => ({
      id: deck.deckId,
      name: deck.name,
      kind: "own" as const,
      identityCardId: deck.identityCardId,
      cards: deck.cards,
    })),
  ];
}

export function catalogDecksWithCard(
  cardId: CardDefinitionId,
  decks: readonly CatalogUsageDeck[],
  locale: string,
): CatalogCardDeckUsage[] {
  const collator = new Intl.Collator(locale, {
    numeric: true,
    sensitivity: "base",
  });
  return decks
    .map((deck) => ({
      id: deck.id,
      name: deck.name,
      kind: deck.kind,
      quantity:
        deck.cards.reduce(
          (sum, entry) => sum + (entry.cardId === cardId ? entry.quantity : 0),
          0,
        ) + (deck.identityCardId === cardId ? 1 : 0),
    }))
    .filter((deck) => deck.quantity > 0)
    .sort(
      (a, b) =>
        collator.compare(a.name, b.name) ||
        a.kind.localeCompare(b.kind) ||
        a.id.localeCompare(b.id),
    );
}
