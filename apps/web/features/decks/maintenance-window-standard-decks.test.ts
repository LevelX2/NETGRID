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
  it("offers the current decks with the new set enabled, without requiring Classic or Proteus", () => {
    expect(decks.map((deck) => deck.standardDeckId)).toEqual([
      "standard_runner_mobile_werkstatt",
      "standard_corp_geplanter_verschleiss",
      "standard_corp_mauerwerk_zum_werkspreis",
    ]);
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
