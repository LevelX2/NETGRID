import { createRuntimeCardsById } from "@netgrid/catalog";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { matchCardPoolFromAddons } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { snapshotAllowedForMatchCardPool } from "./deck-match-filters";

const cardsById = createRuntimeCardsById();
const decks = standardDeckCatalogData.decks.filter((deck) =>
  deck.cards.some((c) => cardsById[c.cardId]?.setId === "maintenance-window"),
);

describe("Maintenance Window standard-deck selection", () => {
  it("offers both current decks with the new set enabled, without requiring Classic or Proteus", () => {
    expect(decks).toHaveLength(2);
    for (const deck of decks) {
      for (const pool of [
        matchCardPoolFromAddons({ "maintenance-window": true }),
        matchCardPoolFromAddons({
          classic: true,
          proteus: true,
          "maintenance-window": true,
        }),
      ])
        expect(snapshotAllowedForMatchCardPool(deck, pool, cardsById)).toBe(
          true,
        );
      for (const pool of [
        matchCardPoolFromAddons({}),
        matchCardPoolFromAddons({ classic: true, proteus: true }),
      ])
        expect(snapshotAllowedForMatchCardPool(deck, pool, cardsById)).toBe(
          false,
        );
    }
  });
});
