import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { describe, it, expect } from "vitest";
import names from "./standard-deck-names.json";
import { APP_LOCALES } from "./locale";
import {
  displayDeckName,
  matchDeckName,
  standardDeckName,
} from "./standard-deck-names";

describe("standard deck names", () => {
  it("covers every active catalog ID in each UI language", () => {
    const ids = standardDeckCatalogData.decks
      .filter((deck) => deck.status === "active")
      .map((deck) => deck.standardDeckId);
    expect(Object.keys(names).sort()).toEqual(ids.sort());
    for (const [id, translations] of Object.entries(names)) {
      expect(Object.keys(translations).sort(), id).toEqual(
        [...APP_LOCALES].sort(),
      );
      for (const locale of APP_LOCALES) {
        const name = standardDeckName(id, locale);
        expect(name, id).toBe(name.trim());
        expect(name, id).not.toMatch(/[\r\n]/);
        expect(name.length, id).toBeGreaterThan(0);
      }
    }
  });

  it("resolves the assigned standard deck independently of the stored title", () => {
    const own = "standard_runner_umweg_uebers_archiv";
    const opponent = "standard_corp_noch_eine_tuer";
    const legacyRunnerTitle = "Old Runner recording";
    const legacyCorpTitle = "Old Corp recording";
    const legacyMetadata = {
      identityCardId: 1,
      cardPoolSnapshotId: "historical-pool",
      formatProfileId: "historical-format",
      deckHash: "fixture",
    };
    const historicalView = {
      deckMetadata: {
        own: { ...legacyMetadata, side: "runner", deckName: legacyRunnerTitle },
        opponent: {
          ...legacyMetadata,
          side: "corp",
          deckName: legacyCorpTitle,
        },
      },
    } as const;
    const view = {
      ...historicalView,
      ownDeckGuideRef: { standardDeckId: own },
      aiOpponentStandardDeckId: opponent,
    };
    for (const locale of APP_LOCALES) {
      expect(matchDeckName(view, "own", locale)).toBe(names[own][locale]);
      expect(matchDeckName(view, "opponent", locale)).toBe(
        names[opponent][locale],
      );
      expect(matchDeckName(historicalView, "own", locale)).toBe(
        legacyRunnerTitle,
      );
      expect(matchDeckName(historicalView, "opponent", locale)).toBe(
        legacyCorpTitle,
      );
      expect(displayDeckName(legacyRunnerTitle, undefined, locale)).toBe(
        legacyRunnerTitle,
      );
      expect(displayDeckName(legacyRunnerTitle, own, locale)).toBe(
        names[own][locale],
      );
    }
    expect(new Set(Object.values(names[own])).size).toBe(APP_LOCALES.length);
    expect(() => standardDeckName("unknown", "fr")).toThrow(
      "standard_deck_name_missing:unknown:fr",
    );
  });
});
