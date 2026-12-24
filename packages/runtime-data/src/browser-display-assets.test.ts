import { describe, expect, it } from "vitest";
import {
  fullCardImageCollections,
  localizedDeCardSkinData,
} from "./browser-display-assets";
import {
  fullCardImageCollections as productionCollections,
  localizedDeCardSkinData as productionLocalizedCards,
} from "./display-assets";

type Language = "de" | "en" | "fr";
type Edition = { file: string; sha256: string };
type Card = {
  cardId: number;
  printingId: string;
  title: Partial<Record<Language, string>>;
} & Partial<Record<Language, Edition>>;

const identity = (card: { cardId: number; printingId: string }) =>
  `${card.cardId}:${card.printingId}`;

describe("browser display assets", () => {
  it("retains every active collection, card, title and language binding", () => {
    const browserCollectionsByDirectory = new Map(
      fullCardImageCollections.map((collection) => [
        collection.assetDirectory,
        collection,
      ]),
    );
    expect(
      fullCardImageCollections.map((c) => c.assetDirectory).sort(),
    ).toEqual(productionCollections.map((c) => c.assetDirectory).sort());
    expect(browserCollectionsByDirectory.size).toBe(
      fullCardImageCollections.length,
    );
    for (const production of productionCollections) {
      const browser = browserCollectionsByDirectory.get(
        production.assetDirectory,
      )!;
      expect(browser.data.schemaVersion).toBe(production.data.schemaVersion);
      expect(browser.data.imageFormat).toBe(production.data.imageFormat);
      const browserByIdentity = new Map(
        browser.data.cards.map((card) => [identity(card), card]),
      );
      expect(
        browser.data.cards.map(identity).sort(),
        production.assetDirectory,
      ).toEqual(production.data.cards.map(identity).sort());
      expect(browserByIdentity.size, production.assetDirectory).toBe(
        browser.data.cards.length,
      );
      for (const source of production.data.cards) {
        const card: Card = source;
        const projected: Card = browserByIdentity.get(identity(card))!;
        expect(projected.cardId).toBe(card.cardId);
        expect(projected.printingId).toBe(card.printingId);
        expect(projected.title).toEqual(card.title);
        for (const language of ["de", "en", "fr"] as const) {
          expect(Object.hasOwn(projected, language)).toBe(
            Object.hasOwn(card, language),
          );
          const edition = card[language];
          if (edition)
            expect(projected[language]).toEqual({
              file: edition.file,
              sha256: edition.sha256,
            });
        }
        expect(Object.keys(projected).sort()).toEqual(
          [
            "cardId",
            "printingId",
            "title",
            ...["en", "de", "fr"].filter((language) =>
              Object.hasOwn(card, language),
            ),
          ].sort(),
        );
      }
    }
  });

  it("retains German display lookups without artwork prompts or source rules", () => {
    const localizedByIdentity = (
      left: { cardId: number; printingId: string },
      right: { cardId: number; printingId: string },
    ) => identity(left).localeCompare(identity(right));
    expect(new Set(localizedDeCardSkinData.cards.map(identity)).size).toBe(
      localizedDeCardSkinData.cards.length,
    );
    expect(
      [...localizedDeCardSkinData.cards].sort(localizedByIdentity),
    ).toEqual(
      productionLocalizedCards.cards
        .filter((card) => card.displayOnly)
        .map((card) => ({
          cardId: card.cardId,
          printingId: card.printingId,
          displayOnly: card.displayOnly,
          localizedTitle: card.localizedTitle,
          rendered: { full: card.rendered.full },
        }))
        .sort(localizedByIdentity),
    );
  });
});
