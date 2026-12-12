import { createRuntimeCardsById } from "@netgrid/catalog";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { matchCardPoolFromSelection } from "@netgrid/shared";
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
      "standard_corp_modellcup_auftragstakt",
      "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
      "standard_runner_umweg_uebers_archiv",
      "standard_runner_restwert_express",
      "standard_corp_noch_eine_tuer",
      "standard_corp_zoll_oder_zunder",
    ]);
    for (const deck of decks) {
      for (const pool of [
        matchCardPoolFromSelection({
          "originalset-v1": true,
          "maintenance-window": true,
        }),
        matchCardPoolFromSelection({
          "originalset-v1": true,
          classic: true,
          proteus: true,
          "maintenance-window": true,
        }),
      ])
        expect(snapshotAllowedForMatchCardPool(deck, pool, cardsById)).toBe(
          true,
        );
      const withoutOriginal = snapshotAllowedForMatchCardPool(
        deck,
        "maintenance-window",
        cardsById,
      );
      expect(withoutOriginal).toBe(
        [
          "standard_corp_geplanter_verschleiss",
          "standard_corp_modellcup_auftragstakt",
          "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
          "standard_runner_umweg_uebers_archiv",
          "standard_runner_restwert_express",
          "standard_corp_noch_eine_tuer",
          "standard_corp_zoll_oder_zunder",
        ].includes(deck.standardDeckId),
      );
      for (const pool of [
        matchCardPoolFromSelection({ "originalset-v1": true }),
        matchCardPoolFromSelection({
          "originalset-v1": true,
          classic: true,
          proteus: true,
        }),
      ])
        expect(snapshotAllowedForMatchCardPool(deck, pool, cardsById)).toBe(
          false,
        );
    }
  });
});
