import { describe, expect, it, vi } from "vitest";

vi.mock("@netgrid/runtime-data/browser-display-assets", () => {
  const hash = "a".repeat(64);
  const germanHash = "b".repeat(64);
  return {
    localizedDeCardSkinData: { cards: [] },
    fullCardImageCollections: [
      {
        assetDirectory: "generated-future-family",
        data: {
          schemaVersion: "generated-card-images-v1",
          imageFormat: "full_card",
          assetDirectory: "generated-future-family",
          cards: [
            {
              cardId: 9001,
              printingId: "future_card",
              title: { de: "Neue Karte", en: "New Card" },
              en: {
                file: `generated-future-family/future_card-en-${hash.slice(0, 16)}.webp`,
                sha256: hash,
              },
              de: {
                file: `generated-future-family/future_card-de-${germanHash.slice(0, 16)}.webp`,
                sha256: germanHash,
              },
            },
          ],
        },
      },
    ],
  };
});

import {
  GENERATED_CARD_IMAGES,
  cardImageLanguage,
  fullCardImageAsset,
  isGeneratedCardImageId,
  localizedCardTitle,
} from "./card-image-manifest";

describe("shared full-card image registration", () => {
  it("uses a newly activated family without adding a family-specific Web import", () => {
    const hash = "a".repeat(64);
  const germanHash = "b".repeat(64);
    expect(isGeneratedCardImageId(9001)).toBe(true);
    expect(GENERATED_CARD_IMAGES.future_card).toBe(
      `generated-future-family/future_card-en-${hash.slice(0, 16)}.webp`,
    );
    expect(cardImageLanguage(9001, "de")).toBe("de");
    expect(cardImageLanguage(9001, "fr")).toBe("en");
    expect(localizedCardTitle(9001, "de")).toBe("Neue Karte");
    expect(fullCardImageAsset(9001, "en")?.sha256).toBe(hash);
    expect(fullCardImageAsset(9001, "de")).toMatchObject({
      printingId: "future_card",
      file: `generated-future-family/future_card-de-${germanHash.slice(0, 16)}.webp`,
      sha256: germanHash,
    });
  });
});
