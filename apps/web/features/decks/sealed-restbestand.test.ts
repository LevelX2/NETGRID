import { describe, expect, it } from "vitest";
import {
  deckCardsFromTableLayout,
  type DeckTableLayout,
} from "./deck-table-model";
import {
  sealedAvailableCopies,
  sealedDeckQuantities,
  sealedLibraryCardVisible,
} from "./sealed-restbestand";

const origins = { 41: { quantity: 2 }, 42: { quantity: 1 } };
const layout = (left: number[], right: number[]): DeckTableLayout => ({
  schemaVersion: "deck-table-layout-v0.1",
  showPileNames: false,
  piles: [left, right].map((ids, index) => ({
    id: `pile-${index}`,
    order: index,
    sortMode: "free",
    entries: ids.map((cardId, order) => ({ cardId, quantity: 1, order })),
  })),
});
const counts = (table: DeckTableLayout) =>
  sealedDeckQuantities(deckCardsFromTableLayout(table));

describe("private Sealed remaining-copy filter", () => {
  it("subtracts every instance in the current deck, including separate rows of the same title", () => {
    const used = sealedDeckQuantities([
      { cardId: 41, quantity: 1 },
      { cardId: 41, quantity: 1 },
      { cardId: 42, quantity: 1 },
    ]);
    expect(sealedAvailableCopies(origins, used, 41)).toBe(0);
    expect(sealedAvailableCopies(origins, used, 42)).toBe(0);
    expect(sealedAvailableCopies(origins, used, 999)).toBe(0);
    expect(sealedLibraryCardVisible(origins, used, 999, false)).toBe(false);
  });
  it("adding the final copy across piles hides the title and removing it returns the same title", () => {
    const one = counts(layout([41], []));
    const two = counts(layout([41], [41]));
    expect(sealedAvailableCopies(origins, one, 41)).toBe(1);
    expect(sealedLibraryCardVisible(origins, one, 41, true)).toBe(true);
    expect(sealedAvailableCopies(origins, two, 41)).toBe(0);
    expect(sealedLibraryCardVisible(origins, two, 41, true)).toBe(false);
    expect(sealedLibraryCardVisible(origins, two, 41, false)).toBe(true);
    expect(
      sealedLibraryCardVisible(origins, counts(layout([], [41])), 41, true),
    ).toBe(true);
  });
  it("moves between piles without taking another copy and treats alternative drafts independently", () => {
    const original = counts(layout([41], [41, 42]));
    const moved = counts(layout([42, 41, 41], []));
    expect(moved).toEqual(original);
    expect(sealedAvailableCopies(origins, moved, 41)).toBe(0);
    const alternate = counts(layout([], [42]));
    expect(sealedAvailableCopies(origins, alternate, 41)).toBe(2);
    expect(sealedAvailableCopies(origins, original, 41)).toBe(0);
  });
});
