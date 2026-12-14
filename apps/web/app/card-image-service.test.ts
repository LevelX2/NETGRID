import { describe, expect, it } from "vitest";
import {
  localizedDeCardTitle,
  fullCardImageAsset,
  isGeneratedCardImageId,
} from "./card-image-manifest";
import {
  maintenanceWindowCardImageData,
  repeatIntrusionPatternsCardImageData,
  localizedDeCardSkinData,
} from "@netgrid/runtime-data/display-assets";
import { fullCardImageCollections } from "@netgrid/runtime-data/browser-display-assets";
import { hasGeneratedCardArt } from "../features/cards/CardTextRendering";
import {
  localCardImageUrl,
  withCardImageCollectionRevision,
  withCardImageVariant,
} from "../features/cards/card-image-service";
import { readFileSync } from "node:fs";

describe("card image client service", () => {
  it("keeps source preference in the image URL and English default", () => {
    const normal = new URL(localCardImageUrl(650)!, "http://netgrid.local");
    const personal = new URL(
      localCardImageUrl(650, { sourcePreference: "personal" })!,
      "http://netgrid.local",
    );
    expect(normal.searchParams.get("source")).toBe("netgrid");
    expect(personal.searchParams.get("source")).toBe("personal");
    expect(personal.pathname).toBe(normal.pathname);
    expect(personal.searchParams.get("v")).toBe(normal.searchParams.get("v"));
  });
  it("refuses a full face whose path no longer binds its printing, language and hash", () => {
    const card = fullCardImageCollections.find(
        (collection) =>
          collection.assetDirectory === "generated-maintenance-window",
      )!.data.cards[0]!,
      original = card.en.file;
    try {
      for (const file of [
        "../outside.webp",
        "C:/outside.webp",
        original.replace("-en-", "-de-"),
        original.replace(card.en.sha256.slice(0, 16), "0".repeat(16)),
      ]) {
        card.en.file = file;
        expect(fullCardImageAsset(card.cardId, "en")).toBeUndefined();
        expect(localCardImageUrl(card.cardId)).toBeUndefined();
      }
    } finally {
      card.en.file = original;
    }
  });
  it("uses each complete face's own content hash and keeps full faces free of demo overlays", () => {
    for (const card of [
      ...maintenanceWindowCardImageData.cards,
      ...repeatIntrusionPatternsCardImageData.cards,
    ]) {
      expect(isGeneratedCardImageId(card.cardId)).toBe(true);
      expect(hasGeneratedCardArt(card.cardId)).toBe(false);
      expect(localCardImageUrl(card.cardId)).toBe(
        `/api/card-images/${card.cardId}?v=${card.en.sha256}&source=netgrid`,
      );
      expect(localCardImageUrl(card.cardId, { language: "de" })).toBe(
        `/api/card-images/${card.cardId}?skin=de&v=${card.de.sha256}&source=netgrid`,
      );
      expect(fullCardImageAsset(card.cardId, "de")).toEqual({
        printingId: card.printingId,
        ...card.de,
      });
    }
    expect(hasGeneratedCardArt(602)).toBe(true);
    expect(hasGeneratedCardArt(593)).toBe(true);
    expect(fullCardImageAsset(602, "de")).toBeUndefined();
  });
  it("keeps generated and local O:NR image URLs versioned", () => {
    expect(localCardImageUrl(588)).toBe(
      "/api/card-images/588?v=2026-12-06-lossless-webp-assets-4&source=netgrid",
    );
    expect(localCardImageUrl(2)).toBe(
      "/api/card-images/2?v=2026-12-06-lossless-webp-assets-4&source=netgrid",
    );
    expect(localCardImageUrl(129)).toBe(
      `/api/card-images/129?v=${fullCardImageAsset(129, "en")!.sha256}&source=netgrid`,
    );
    expect(localCardImageUrl(5)).toBe(
      `/api/card-images/5?v=${fullCardImageAsset(5, "en")!.sha256}&source=netgrid`,
    );
  });

  it("does not mint image URLs for hidden or unsupported identifiers", () => {
    expect(localCardImageUrl(undefined)).toBeUndefined();
    expect(localCardImageUrl(null)).toBeUndefined();
    expect(localCardImageUrl(-1)).toBeUndefined();
  });

  it("uses English when the requested German or French edition is absent", () => {
    for (const language of ["de", "fr"] as const) {
      expect(localCardImageUrl(2, { language })).toBe(localCardImageUrl(2));
    }
    expect(localCardImageUrl(650, { language: "fr" })).toBe(
      localCardImageUrl(650),
    );
  });

  it("supports a registered French full face with its own language and hash", () => {
    const card = fullCardImageCollections.find(
      (collection) =>
        collection.assetDirectory === "generated-maintenance-window",
    )!.data.cards[0]! as {
      cardId: number;
      printingId: string;
      fr?: { file: string; sha256: string };
    };
    const original = card.fr;
    const sha256 = "f".repeat(64);
    try {
      card.fr = {
        file: `generated-maintenance-window/${card.printingId}-fr-${sha256.slice(0, 16)}.webp`,
        sha256,
      };
      expect(localCardImageUrl(card.cardId, { language: "fr" })).toBe(
        `/api/card-images/${card.cardId}?skin=fr&v=${sha256}&source=netgrid`,
      );
      expect(fullCardImageAsset(card.cardId, "fr")).toMatchObject({
        ...card.fr,
      });
    } finally {
      if (original) card.fr = original;
      else delete card.fr;
    }
  });

  it("prefers registered German display-only card skins when requested", () => {
    expect(
      localCardImageUrl(400, {
        language: "de",
      }),
    ).toBe(
      "/api/card-images/400?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid",
    );
    expect(localCardImageUrl(2, { language: "de" })).toBe(
      "/api/card-images/2?v=2026-12-06-lossless-webp-assets-4&source=netgrid",
    );
  });

  it.each([
    [561, "Erdferkel"],
    [562, "Veraltete Schnittstellenroutinen"],
    [563, "Bizarre Verschlüsselung"],
    [564, "Chester Mix"],
    [565, "Chimäre"],
    [566, "Heulsuse"],
    [567, "Stationsnetz Crystal Palace"],
    [568, "Eingreifteam"],
    [569, "Dieter Esslin"],
    [570, "Dr. Dreff"],
    [571, "Jenny Jett"],
    [572, "Stadtnetz Jerusalem"],
    [573, "Namatoki Plaza"],
    [574, "Stadtnetz New Galveston"],
    [575, "Olivia Salazar"],
    [576, "Omni Kismet, Ph.D."],
    [577, "Stadtnetz Paris"],
    [578, "Falsche Fährten"],
    [579, "Stadtnetz Rio de Janeiro"],
    [580, "Mobiles U-Boot"],
    [581, "Stadtnetz Singapur"],
    [582, "Tesserakt-Fortbau"],
    [583, "Machtkampf Tokio–Chiba"],
    [584, "Turbeau Delacroix"],
    [585, "24-Stunden-Überwachung"],
    [586, "Stadtnetz Washington, D.C."],
  ] as const)(
    "serves the authored German upgrade %s with its own title",
    (id, title) => {
      expect(localCardImageUrl(id, { language: "de" })).toBe(
        `/api/card-images/${id}?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid`,
      );
      expect(localizedDeCardTitle(id)).toBe(title);
      expect(hasGeneratedCardArt(id)).toBe(false);
    },
  );

  it.each([
    [433, "Aspisviper"],
    [434, "Kugel und Kette"],
    [435, "Banpei"],
    [436, "Bolter-Batterie"],
    [437, "Großer Hund"],
    [438, "Kleiner Hund"],
    [439, "Cerberus"],
    [440, "Aschenputtel"],
    [441, "Codeleiche"],
    [442, "Kortexscanner"],
  ] as const)(
    "serves the first German original ICE %s with its own title",
    (id, title) => {
      expect(localCardImageUrl(id, { language: "de" })).toBe(
        `/api/card-images/${id}?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid`,
      );
      expect(localizedDeCardTitle(id)).toBe(title);
      expect(localCardImageUrl(id, { language: "en" })).toBe(
        `/api/card-images/${id}?v=${fullCardImageAsset(id, "en")!.sha256}&source=netgrid`,
      );
    },
  );

  it("serves all 291 corporation faces in German, including the final expansion agendas and upgrades", () => {
    expect(localizedDeCardSkinData.cards).toHaveLength(291);
    expect(
      localizedDeCardSkinData.cards.filter(
        (card) =>
          card.sourceSetId !== "originalset-v1" &&
          ["agenda", "upgrade"].includes(card.type),
      ),
    ).toHaveLength(32);
    for (const card of localizedDeCardSkinData.cards) {
      expect(localCardImageUrl(card.cardId, { language: "de" })).toBe(
        `/api/card-images/${card.cardId}?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid`,
      );
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("exposes registered German card titles", () => {
    expect(localizedDeCardTitle(400)).toBe("KI-Finanzvorstand");
    expect(localizedDeCardTitle(2)).toBeUndefined();
    expect(localizedDeCardTitle(213)).toBe("Afrit");
  });

  it("serves every German original, Proteus and Classic ICE with its authored title", () => {
    const ice = localizedDeCardSkinData.cards.filter(
      (card) => card.type === "ice",
    );
    expect(ice).toHaveLength(106);
    for (const card of ice) {
      expect(localCardImageUrl(card.cardId, { language: "de" })).toBe(
        `/api/card-images/${card.cardId}?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid`,
      );
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("serves all 56 German Nodes across three sets with authored titles and asset identities", () => {
    const nodes = localizedDeCardSkinData.cards.filter(
      (card) => card.type === "asset",
    );
    expect(nodes).toHaveLength(56);
    expect(nodes.slice(0, 10).map((card) => card.cardId)).toEqual([
      520, 521, 522, 523, 524, 525, 526, 527, 528, 529,
    ]);
    for (const card of nodes) {
      expect(localCardImageUrl(card.cardId, { language: "de" })).toBe(
        `/api/card-images/${card.cardId}?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid`,
      );
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("adds runtime variants only to the protected local image route", () => {
    expect(
      withCardImageVariant("/api/card-images/588?v=current", "thumb"),
    ).toBe("/api/card-images/588?v=current&variant=thumb&previewVersion=1");
    expect(
      withCardImageVariant("https://example.invalid/card.webp", "full"),
    ).toBe("https://example.invalid/card.webp");
    expect(withCardImageVariant(undefined, "preview")).toBeUndefined();
  });

  it("serves all 38 German Operations with their own authored titles", () => {
    const operations = localizedDeCardSkinData.cards.filter(
      (card) => card.type === "operation",
    );
    expect(operations.map((card) => card.cardId)).toEqual([
      493, 494, 495, 496, 497, 498, 499, 500, 501, 502, 503, 504, 505, 506, 507,
      508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518, 519, 104, 105, 106,
      107, 108, 109, 110, 111, 20, 21, 22,
    ]);
    for (const card of operations) {
      expect(localCardImageUrl(card.cardId, { language: "de" })).toBe(
        `/api/card-images/${card.cardId}?skin=de&v=2026-12-12-localized-de-webp-24&source=netgrid`,
      );
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("binds protected image URLs to a validated collection revision", () => {
    expect(
      withCardImageCollectionRevision(
        "/api/card-images/588?v=current&variant=thumb",
        59,
      ),
    ).toBe(
      "/api/card-images/588?v=current&variant=thumb&collectionRevision=59",
    );
    expect(
      withCardImageCollectionRevision("https://example.invalid/card.webp", 59),
    ).toBe("https://example.invalid/card.webp");
    expect(
      withCardImageCollectionRevision(
        "/api/card-images/588?v=current",
        undefined,
      ),
    ).toBe("/api/card-images/588?v=current");
  });

  it("switches a known image-mode card to its text layout after all image sources fail", () => {
    const source = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain(
      "const [cardImageUnavailable, setCardImageUnavailable] = useState(false)",
    );
    expect(source).toMatch(
      /const usesTextCardLayout\s*=\s*displayMode === "text-card"\s*\|\|\s*\(displayMode === "placeholder" && !cardImageUrl\)/u,
    );
    expect(source).toContain(
      "onUnavailable={() => setCardImageUnavailable(true)}",
    );
    expect(source).not.toContain('alt={`Kartenbild ${card.title ?? "Karte"}`}');
  });
});
