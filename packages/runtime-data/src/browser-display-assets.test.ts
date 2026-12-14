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

describe("browser display assets", () => {
  it("retains every active collection, card, title and language binding", () => {
    expect(fullCardImageCollections.map((c) => c.assetDirectory)).toEqual(
      productionCollections.map((c) => c.assetDirectory),
    );
    for (const [index, production] of productionCollections.entries()) {
      const browser = fullCardImageCollections[index]!;
      expect(browser.data.schemaVersion).toBe(production.data.schemaVersion);
      expect(browser.data.imageFormat).toBe(production.data.imageFormat);
      expect(browser.data.cards.map((card) => card.cardId)).toEqual(
        production.data.cards.map((card) => card.cardId),
      );
      for (const [cardIndex, source] of production.data.cards.entries()) {
        const card: Card = source;
        const projected: Card = browser.data.cards[cardIndex]!;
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
    expect(localizedDeCardSkinData.cards).toEqual(
      productionLocalizedCards.cards
        .filter((card) => card.displayOnly)
        .map((card) => ({
          cardId: card.cardId,
          printingId: card.printingId,
          displayOnly: card.displayOnly,
          localizedTitle: card.localizedTitle,
          rendered: { full: card.rendered.full },
        })),
    );
  });
});
