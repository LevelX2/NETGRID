import { createRuntimeCardsById } from "@netgrid/catalog";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import {
  matchCardPoolFromSelection,
  SELECTABLE_CARD_SETS,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { snapshotAllowedForMatchCardPool } from "./deck-match-filters";

const cardsById = createRuntimeCardsById();
const decks = standardDeckCatalogData.decks.filter(
  (deck) =>
    deck.status === "active" &&
    deck.cards.some((c) => cardsById[c.cardId]?.setId === "maintenance-window"),
);
const requiredDeckIds = new Set<string>([
  "standard_runner_mobile_werkstatt",
  "standard_corp_geplanter_verschleiss",
  "standard_corp_mauerwerk_zum_werkspreis",
  "standard_corp_modellcup_auftragstakt",
  "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
  "standard_runner_umweg_uebers_archiv",
  "standard_runner_restwert_express",
  "standard_corp_noch_eine_tuer",
  "standard_corp_zoll_oder_zunder",
  "standard_runner_gestohlenes_feuer",
  "standard_corp_schichtwechsel",
]);

describe("Maintenance Window standard-deck selection", () => {
  it("keeps the reviewed decks selectable without requiring Classic or Proteus", () => {
    const currentIds = decks.map((deck) => deck.standardDeckId);
    expect(new Set(currentIds).size).toBe(currentIds.length);
    expect(currentIds).toEqual(expect.arrayContaining([...requiredDeckIds]));
    for (const deck of decks.filter((entry) =>
      requiredDeckIds.has(entry.standardDeckId),
    )) {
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
          "standard_runner_gestohlenes_feuer",
          "standard_corp_schichtwechsel",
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

  it.each(decks)(
    "selects $standardDeckId with its actual sets and rejects each missing set",
    (deck) => {
      const requiredSets = new Set(
        deck.cards.map((entry) => cardsById[entry.cardId]!.setId),
      );
      const minimalPool = matchCardPoolFromSelection(
        Object.fromEntries([...requiredSets].map((setId) => [setId, true])),
      );
      const allSets = Object.fromEntries(
        SELECTABLE_CARD_SETS.map((set) => [set.setId, true]),
      );
      for (const pool of [minimalPool, matchCardPoolFromSelection(allSets)])
        expect(snapshotAllowedForMatchCardPool(deck, pool, cardsById)).toBe(
          true,
        );
      for (const setId of requiredSets) {
        const missingSetPool = matchCardPoolFromSelection({
          ...allSets,
          [setId]: false,
        });
        expect(
          snapshotAllowedForMatchCardPool(deck, missingSetPool, cardsById),
          `Deck ${deck.standardDeckId} without ${setId}`,
        ).toBe(false);
      }
    },
  );
});
