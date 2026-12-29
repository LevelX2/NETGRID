import { createRuntimeCardsById } from "@netgrid/catalog";
import { describe, expect, it } from "vitest";
import {
  localizedDeCardTitle,
  LOCAL_CARD_IMAGE_VERSION,
  GENERATED_CARD_IMAGE_PREVIEW_VERSION,
  LOCALIZED_DE_CARD_IMAGE_VERSION,
  fullCardImageAsset,
  fullCardImageBinding,
  isGeneratedCardImageId,
  testCardImageAsset,
} from "./card-image-manifest";
import {
  maintenanceWindowCardImageData,
  repeatIntrusionPatternsCardImageData,
  localizedDeCardSkinData,
} from "@netgrid/runtime-data/display-assets";
import {
  fullCardImageCollections,
  systemIdentities,
} from "@netgrid/runtime-data/browser-display-assets";
import { hasGeneratedCardArt } from "../features/cards/CardTextRendering";
import {
  localCardImageUrl,
  withCardImageVariant,
} from "../features/cards/card-image-service";
import { readFileSync } from "node:fs";

const fixedDeHash = (cardId: number) =>
  localizedDeCardSkinData.cards.find((card) => card.cardId === cardId)!.rendered
    .fullSha256;
// A protected image URL is bound to the card, language, content and source.
// Serialization/ordering of independent query parameters is not a contract.
function assertImageUrl(url: string | undefined, id: number, version: string, skin?: "de" | "fr") {
  expect(url).toBeDefined();
  const parsed = new URL(url!, "http://netgrid.local");
  expect(parsed.origin).toBe("http://netgrid.local");
  expect(parsed.pathname).toBe(`/api/card-images/${id}`);
  expect(parsed.searchParams.get("v")).toBe(version);
  expect(parsed.searchParams.get("skin")).toBe(skin ?? null);
  expect(parsed.searchParams.get("source")).toBe("netgrid");
}

const oldSets = ["originalset-v1", "proteus", "classic"];
const oldCorpTypes = ["ice", "asset", "agenda", "operation", "upgrade"];
const historicalCorpSkins = () => localizedDeCardSkinData.cards.filter(
  (card) => oldSets.includes(card.sourceSetId) && oldCorpTypes.includes(card.type),
);

describe("card image client service", () => {
  it("keeps source preference in the image URL and English default", () => {
    const normal = new URL(localCardImageUrl(650)!, "http://netgrid.local");
    const personal = new URL(
      localCardImageUrl(650, { sourcePreference: "personal" })!,
      "http://netgrid.local",
    );
    expect(normal.searchParams.get("source")).toBe("netgrid");
    expect(personal.searchParams.get("source")).toBe("personal");
    expect(normal.pathname).toBe("/api/card-images/650");
    expect(personal.pathname).toBe(normal.pathname);
    expect(normal.searchParams.has("skin")).toBe(false);
    expect(personal.searchParams.has("skin")).toBe(false);
    expect(normal.searchParams.get("v")).toBe(fullCardImageAsset(650, "en")!.sha256);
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
        original.replace(card.printingId, "another_printing"),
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
      assertImageUrl(localCardImageUrl(card.cardId), card.cardId, card.en.sha256);
      assertImageUrl(localCardImageUrl(card.cardId, { language: "de" }), card.cardId, card.de.sha256, "de");
      expect(fullCardImageBinding(card.cardId, "de")).toMatchObject({
        printingId: card.printingId,
        ...card.de,
      });
    }
    expect(hasGeneratedCardArt(602)).toBe(true);
    expect(hasGeneratedCardArt(593)).toBe(true);
    expect(fullCardImageAsset(602, "de")).toBeUndefined();
  });
  it("keeps generated and local O:NR image URLs versioned", () => {
    const testFace = testCardImageAsset(588)!;
    expect(testFace.sha256).toMatch(/^[a-f0-9]{64}$/);
    assertImageUrl(localCardImageUrl(588), 588, testFace.sha256);
    assertImageUrl(localCardImageUrl(2), 2, LOCAL_CARD_IMAGE_VERSION);
    for (const id of [129, 5]) assertImageUrl(localCardImageUrl(id), id, fullCardImageAsset(id, "en")!.sha256);
  });

  it("uses each fixed-path system identity hash as its URL version", () => {
    for (const identity of systemIdentities)
      expect(localCardImageUrl(identity.cardId)).toBe(
        `/api/card-images/${identity.cardId}?v=${identity.sha256}&source=netgrid`,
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
      assertImageUrl(localCardImageUrl(card.cardId, { language: "fr" }), card.cardId, sha256, "fr");
      expect(fullCardImageAsset(card.cardId, "fr")).toMatchObject({
        printingId: card.printingId,
        file: card.fr.file,
        sha256: card.fr.sha256,
      });
    } finally {
      if (original) card.fr = original;
      else delete card.fr;
    }
  });

  it("prefers registered German display-only card skins when requested", () => {
    assertImageUrl(localCardImageUrl(400, { language: "de" }), 400, fixedDeHash(400), "de");
    assertImageUrl(localCardImageUrl(2, { language: "de" }), 2, LOCAL_CARD_IMAGE_VERSION);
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
      assertImageUrl(localCardImageUrl(id, { language: "de" }), id, fixedDeHash(id), "de");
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
      assertImageUrl(localCardImageUrl(id, { language: "de" }), id, fixedDeHash(id), "de");
      expect(localizedDeCardTitle(id)).toBe(title);
      assertImageUrl(localCardImageUrl(id, { language: "en" }), id, fullCardImageAsset(id, "en")!.sha256);
    },
  );

  it("serves all 291 corporation faces in German, including the final expansion agendas and upgrades", () => {
    const historical = historicalCorpSkins();
    const expected = Object.values(createRuntimeCardsById()).filter(
      (card) => oldSets.includes(card.setId) && oldCorpTypes.includes(card.type),
    );
    expect(historical).toHaveLength(291);
    expect(historical.map((card) => card.cardId).sort((a,b)=>a-b)).toEqual(
      expected.map((card)=>card.catalogCardId).sort((a,b)=>a-b),
    );
    expect(historical.filter((card) => card.sourceSetId !== "originalset-v1" && ["agenda", "upgrade"].includes(card.type))).toHaveLength(32);
    for (const card of historical) {
      assertImageUrl(localCardImageUrl(card.cardId, { language: "de" }), card.cardId, fixedDeHash(card.cardId), "de");
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("exposes registered German card titles", () => {
    expect(localizedDeCardTitle(400)).toBe("KI-Finanzvorstand");
    expect(localizedDeCardTitle(2)).toBeUndefined();
    expect(localizedDeCardTitle(213)).toBe("Afrit");
  });

  it("serves every German original, Proteus and Classic ICE with its authored title", () => {
    const ice = historicalCorpSkins().filter(
      (card) => card.type === "ice",
    );
    expect(ice).toHaveLength(106);
    for (const card of ice) {
      assertImageUrl(localCardImageUrl(card.cardId, { language: "de" }), card.cardId, fixedDeHash(card.cardId), "de");
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("serves all 56 German Nodes across three sets with authored titles and asset identities", () => {
    const nodes = historicalCorpSkins().filter(
      (card) => card.type === "asset",
    );
    expect(nodes).toHaveLength(56);
    const expected = Object.values(createRuntimeCardsById()).filter(
      (card) => oldSets.includes(card.setId) && card.type === "asset",
    );
    expect(nodes.map((card) => card.cardId).sort((a,b)=>a-b)).toEqual(
      expected.map((card)=>card.catalogCardId).sort((a,b)=>a-b),
    );
    for (const card of nodes) {
      assertImageUrl(localCardImageUrl(card.cardId, { language: "de" }), card.cardId, fixedDeHash(card.cardId), "de");
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("adds runtime variants only to the protected local image route", () => {
    const variantUrl = new URL(withCardImageVariant("/api/card-images/588?v=current&source=personal", "thumb")!, "http://netgrid.local");
    expect(variantUrl.pathname).toBe("/api/card-images/588");
    expect(variantUrl.searchParams.get("v")).toBe("current");
    expect(variantUrl.searchParams.get("source")).toBe("personal");
    expect(variantUrl.searchParams.get("variant")).toBe("thumb");
    expect(variantUrl.searchParams.get("previewVersion")).toBe(String(GENERATED_CARD_IMAGE_PREVIEW_VERSION));
    expect(
      withCardImageVariant("https://example.invalid/card.webp", "full"),
    ).toBe("https://example.invalid/card.webp");
    expect(withCardImageVariant(undefined, "preview")).toBeUndefined();
  });

  it("serves all 38 German Operations with their own authored titles", () => {
    const operations = historicalCorpSkins().filter(
      (card) => card.type === "operation",
    );
    expect(operations.map((card) => card.cardId).sort((a,b)=>a-b)).toEqual([
      493, 494, 495, 496, 497, 498, 499, 500, 501, 502, 503, 504, 505, 506, 507,
      508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518, 519, 104, 105, 106,
      107, 108, 109, 110, 111, 20, 21, 22,
    ].sort((a,b)=>a-b));
    for (const card of operations) {
      assertImageUrl(localCardImageUrl(card.cardId, { language: "de" }), card.cardId, fixedDeHash(card.cardId), "de");
      expect(localizedDeCardTitle(card.cardId)).toBe(card.localizedTitle);
    }
  });

  it("does not turn a browser image into an HTTP variant request", () => {
    const objectUrl = "blob:https://example.invalid/8";
    expect(withCardImageVariant(objectUrl, "thumb")).toBe(objectUrl);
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
