import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { CardImageStore } from "@netgrid/card-images/runtime";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  lookupCardImage,
  imageDir,
  InvalidCardImageSourcePreferenceError,
} from "./card-image-lookup";
import { fullCardImageAsset } from "../../card-image-manifest";
import { writeCardAssetWorkspaceConfig } from "../../../../../scripts/lib/card-asset-workspace.mjs";

// These are lookup/source-priority unit fixtures, including deliberately
// non-published demo printings. Run them in their own explicit Git-mode
// workspace even when the real CI process is configured for package images.
// Actual package resolution is exercised separately by package-selection and
// the real full-card image suites.
const lookupWorkspace = vi.hoisted(() => ({ root: "" }));
vi.mock("@netgrid/card-images/paths", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@netgrid/card-images/paths")>();
  return {
    ...actual,
    resolveNetgridRepositoryRoot: () =>
      lookupWorkspace.root || actual.resolveNetgridRepositoryRoot(),
  };
});
beforeAll(async () => {
  lookupWorkspace.root = await mkdtemp(
    path.join(tmpdir(), "netgrid-card-lookup-workspace-"),
  );
  writeCardAssetWorkspaceConfig({
    root: lookupWorkspace.root,
    mode: "git",
    profile: "web",
  });
});
afterAll(async () => {
  await rm(lookupWorkspace.root, { recursive: true, force: true });
  lookupWorkspace.root = "";
});

const imageFixtures = vi.hoisted(() => {
  const assetDirectory = "generated-lookup-fixtures";
  function edition(printingId: string, language: "en" | "fr") {
    const sha256 = (language === "en" ? "e" : "f").repeat(64);
    return {
      file: `${assetDirectory}/${printingId}-${language}-${sha256.slice(0, 16)}.webp`,
      sha256,
    };
  }
  return {
    assetDirectory,
    englishOnly: {
      cardId: 9001,
      printingId: "lookup_english_only",
      title: { en: "English lookup fixture" },
      en: edition("lookup_english_only", "en"),
    },
    french: {
      cardId: 9002,
      printingId: "lookup_french",
      title: { en: "French lookup fixture", fr: "Image de test" },
      en: edition("lookup_french", "en"),
      fr: edition("lookup_french", "fr"),
    },
    withoutImages: { cardId: 9003, printingId: "lookup_without_images" },
  };
});

vi.mock(
  "@netgrid/runtime-data/browser-display-assets",
  async (importOriginal) => {
    const assets =
      await importOriginal<
        typeof import("@netgrid/runtime-data/browser-display-assets")
      >();
    const fixtureIds = new Set([
      imageFixtures.englishOnly.cardId,
      imageFixtures.french.cardId,
      imageFixtures.withoutImages.cardId,
    ]);
    // Only these fixtures control absence; production manifests remain available.
    return {
      ...assets,
      localizedDeCardSkinData: {
        ...assets.localizedDeCardSkinData,
        cards: assets.localizedDeCardSkinData.cards.filter(
          (card) => !fixtureIds.has(card.cardId),
        ),
      },
      fullCardImageCollections: [
        ...assets.fullCardImageCollections.map((collection) => ({
          ...collection,
          data: {
            ...collection.data,
            cards: collection.data.cards.filter(
              (card) => !fixtureIds.has(card.cardId),
            ),
          },
        })),
        {
          assetDirectory: imageFixtures.assetDirectory,
          data: {
            schemaVersion: "generated-card-images-v1",
            imageFormat: "full_card",
            assetDirectory: imageFixtures.assetDirectory,
            cards: [imageFixtures.englishOnly, imageFixtures.french],
          },
        },
      ],
    };
  },
);

vi.mock("@netgrid/catalog", async (importOriginal) => {
  const catalog = await importOriginal<typeof import("@netgrid/catalog")>();
  return {
    ...catalog,
    createRuntimeCardsById: vi.fn(() => {
      const cards = catalog.createRuntimeCardsById();
      return {
        ...cards,
        ...Object.fromEntries(
          [
            imageFixtures.englishOnly,
            imageFixtures.french,
            imageFixtures.withoutImages,
          ].map(({ cardId, printingId }) => [
            cardId,
            { ...cards[622]!, catalogCardId: cardId, printingId },
          ]),
        ),
      };
    }),
  };
});

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots
      .splice(0)
      .map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe("card image lookup", () => {
  it.each(["netgrid", "personal"])(
    "never reads an installation collection from an HTTP URL (%s)",
    async (source) => {
      const access = vi.spyOn(CardImageStore.prototype, "readCollection");
      try {
        const query =
          "?source=" + source + "&variant=master&collectionRevision=1";
        await expect(
          lookupCardImage(
            "400",
            "https://example.invalid/api/card-images/400" + query,
          ),
        ).resolves.toMatchObject({ kind: "generated" });
        const missing = String(imageFixtures.withoutImages.cardId);
        await expect(
          lookupCardImage(
            missing,
            "https://example.invalid/api/card-images/" + missing + query,
          ),
        ).resolves.toBeNull();
        expect(access).not.toHaveBeenCalled();
      } finally {
        access.mockRestore();
      }
    },
  );
  it.each([undefined, "netgrid", "personal"] as const)(
    "chooses the requested source with both English faces available (%s)",
    async (source) => {
      const asset = fullCardImageAsset(622, "en")!,
        store = await personalFace(asset.printingId);
      await expect(
        lookupCardImage(
          "622",
          `http://netgrid.local/api/card-images/622?v=${asset.sha256}${source ? `&source=${source}` : ""}`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({
        kind: source === "personal" ? "personal" : "generated",
      });
    },
  );

  it.each(["netgrid", "personal"] as const)(
    "uses the other source only when the preferred %s face is absent",
    async (source) => {
      const cardId = String(imageFixtures.withoutImages.cardId);
      const store = await personalFace(imageFixtures.withoutImages.printingId);
      await expect(
        lookupCardImage(
          cardId,
          `http://netgrid.local/api/card-images/${cardId}?source=${source}`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({ kind: "personal" });
      const asset = fullCardImageAsset(622, "en")!;
      await expect(
        lookupCardImage(
          "622",
          `http://netgrid.local/api/card-images/622?v=${asset.sha256}&source=${source}`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({
        kind: "generated",
        versioned: source === "netgrid",
      });
    },
  );

  it.each(["netgrid", "personal"] as const)(
    "keeps the requested German edition ahead of an English import (%s)",
    async (source) => {
      const asset = fullCardImageAsset(622, "de")!,
        store = await personalFace(asset.printingId);
      await expect(
        lookupCardImage(
          "622",
          `http://netgrid.local/api/card-images/622?skin=de&source=${source}`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({ kind: "generated", relativePath: asset.file });
    },
  );

  it.each(["netgrid", "personal"] as const)(
    "uses source priority for English when the requested French face is absent (%s)",
    async (source) => {
      const cardId = String(imageFixtures.englishOnly.cardId);
      const store = await personalFace(imageFixtures.englishOnly.printingId);
      await expect(
        lookupCardImage(
          cardId,
          `http://netgrid.local/api/card-images/${cardId}?skin=fr&source=${source}`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({
        kind: source === "personal" ? "personal" : "generated",
      });
    },
  );

  it.each(["netgrid", "personal"] as const)(
    "keeps a registered French face ahead of an English import (%s)",
    async (source) => {
      const cardId = String(imageFixtures.french.cardId);
      const store = await personalFace(imageFixtures.french.printingId);
      await expect(
        lookupCardImage(
          cardId,
          `http://netgrid.local/api/card-images/${cardId}?skin=fr&source=${source}`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({
        kind: "generated",
        relativePath: imageFixtures.french.fr.file,
        contentHash: imageFixtures.french.fr.sha256,
      });
    },
  );

  it("revalidates the NETGRID replacement so a later preferred import takes effect", async () => {
    const asset = fullCardImageAsset(622, "en")!,
      store = new CardImageStore({ root: await temporaryRoot() }),
      url = `http://netgrid.local/api/card-images/622?source=personal&v=${asset.sha256}`;
    await expect(
      lookupCardImage("622", url, { personalStore: store }),
    ).resolves.toMatchObject({
      kind: "generated",
      versioned: false,
    });
    const imported = await store.putAssetVariants({
      variants: [imageVariant("master"), imageVariant("full")],
    });
    await store.applyBindings("personal", [
      { printingId: asset.printingId, assetHash: imported.assetHash },
    ]);
    await expect(
      lookupCardImage("622", url, { personalStore: store }),
    ).resolves.toMatchObject({ kind: "personal" });
    await store.removeBinding("personal", asset.printingId);
    await expect(
      lookupCardImage("622", url, { personalStore: store }),
    ).resolves.toMatchObject({ kind: "generated", versioned: false });
  });

  it("does not hide a damaged preferred import behind an available NETGRID face", async () => {
    const asset = fullCardImageAsset(622, "en")!,
      store = await personalFace(asset.printingId),
      binding = await store.resolveBinding("personal", asset.printingId),
      imported = await store.readAsset(binding!.assetHash);
    await rm(store.absoluteVariantPath(imported.variants.full!), {
      force: true,
    });
    await expect(
      lookupCardImage(
        "622",
        "http://netgrid.local/api/card-images/622?source=personal",
        { personalStore: store },
      ),
    ).rejects.toMatchObject({ code: "personal_image_invalid" });
    await expect(
      lookupCardImage(
        "622",
        "http://netgrid.local/api/card-images/622?source=netgrid",
        { personalStore: store },
      ),
    ).resolves.toMatchObject({ kind: "generated" });
  });

  it("rejects an invalid source preference", async () => {
    await expect(
      lookupCardImage(
        "622",
        "http://netgrid.local/api/card-images/622?source=unknown",
      ),
    ).rejects.toBeInstanceOf(InvalidCardImageSourcePreferenceError);
  });

  it.each([
    [622, "en"],
    [622, "de"],
    [1183, "en"],
    [1183, "de"],
  ] as const)(
    "finds complete set face %s (%s) under IMAGE_DIR with exact hash versions",
    async (cardId, language) => {
      const personalStore = new CardImageStore({ root: await temporaryRoot() }),
        asset = fullCardImageAsset(cardId, language)!;
      const url = `http://netgrid.local/api/card-images/${cardId}?${language === "de" ? "skin=de&" : ""}v=${asset.sha256}`;
      expect(
        await lookupCardImage(String(cardId), url, { personalStore }),
      ).toMatchObject({
        cardId,
        printingId: asset.printingId,
        kind: "generated",
        relativePath: asset.file,
        absolutePath: path.resolve(imageDir(), asset.file),
        mediaType: "image/webp",
        contentHash: asset.sha256,
        versioned: true,
      });
      expect(
        await lookupCardImage(
          String(cardId),
          url.replace(asset.sha256, "stale"),
          {
            personalStore,
          },
        ),
      ).toMatchObject({ contentHash: asset.sha256, versioned: false });
    },
  );
  it("reuses catalog identities across concurrent thumbnail and preview requests", async () => {
    const personalStore = new CardImageStore({ root: await temporaryRoot() });
    const images = await Promise.all(
      ["thumb", "preview", "thumb"].map((variant) =>
        lookupCardImage(
          "400",
          `http://netgrid.local/api/card-images/400?skin=de&variant=${variant}`,
          { personalStore },
        ),
      ),
    );
    expect(images.every((image) => image?.kind === "localized_de")).toBe(true);
    expect(createRuntimeCardsById).toHaveBeenCalledTimes(1);
    await expect(
      lookupCardImage(
        "function toString() { [native code] }",
        "http://netgrid.local",
        { personalStore },
      ),
    ).resolves.toBeNull();
  });

  it("resolves registered German display-only skin assets through printingId", async () => {
    const root = await temporaryRoot();
    const image = await lookupCardImage(
      "400",
      "http://netgrid.local/api/card-images/400?skin=de&v=test",
      { personalStore: new CardImageStore({ root }) },
    );

    expect(image).toMatchObject({
      cardId: 400,
      printingId: "onr_v1_188_ai-chief-financial-officer",
      kind: "localized_de",
      relativePath: "rendered/full/onr_v1_188_ai-chief-financial-officer.webp",
      versioned: false,
    });
    expect(image?.absolutePath).toContain("data");
    expect(image?.absolutePath).toContain("card-assets");
  });

  it.each([
    [561, "onr_v1_349_aardvark"],
    [562, "onr_v1_350_antiquated-interface-routines"],
    [563, "onr_v1_351_bizarre-encryption-scheme"],
    [564, "onr_v1_352_chester-mix"],
    [565, "onr_v1_353_chimera"],
    [566, "onr_v1_354_crybaby"],
    [567, "onr_v1_355_crystal-palace-station-grid"],
    [568, "onr_v1_356_dedicated-response-team"],
    [569, "onr_v1_357_dieter-esslin"],
    [570, "onr_v1_358_dr-dreff"],
  ] as const)(
    "resolves German upgrade %s to its complete silver face",
    async (id, printingId) => {
      const store = new CardImageStore({ root: await temporaryRoot() });
      await expect(
        lookupCardImage(
          String(id),
          `http://netgrid.local/api/card-images/${id}?skin=de`,
          { personalStore: store },
        ),
      ).resolves.toMatchObject({
        cardId: id,
        printingId,
        kind: "localized_de",
        relativePath: `rendered/full/${printingId}.webp`,
        mediaType: "image/webp",
      });
    },
  );

  it("does not invent German skin assets for cards outside the localized registry", async () => {
    const root = await temporaryRoot();
    const cardId = String(imageFixtures.withoutImages.cardId);
    await expect(
      lookupCardImage(
        cardId,
        `http://netgrid.local/api/card-images/${cardId}?skin=de&v=test`,
        { personalStore: new CardImageStore({ root }) },
      ),
    ).resolves.toBeNull();
  });

  it("uses personal English images after restart and honors an available German edition", async () => {
    const root = await temporaryRoot();
    const writer = new CardImageStore({ root });
    const asset = await writer.putAssetVariants({
      variants: [
        imageVariant("master"),
        imageVariant("thumb"),
        imageVariant("preview"),
        imageVariant("full"),
      ],
    });
    await writer.applyBindings("personal", [
      {
        printingId: "onr_v1_188_ai-chief-financial-officer",
        assetHash: asset.assetHash,
      },
      {
        printingId: imageFixtures.englishOnly.printingId,
        assetHash: asset.assetHash,
      },
    ]);

    const image = await lookupCardImage(
      "400",
      "http://netgrid.local/api/card-images/400?variant=preview&collectionRevision=1&source=personal",
      { personalStore: new CardImageStore({ root }) },
    );

    expect(image).toMatchObject({
      kind: "personal",
      printingId: "onr_v1_188_ai-chief-financial-officer",
      mediaType: "image/webp",
      contentHash: asset.variants.preview?.blobHash,
      variant: "preview",
      collectionRevision: 1,
      versioned: true,
    });
    expect(image?.absolutePath).toBe(
      writer.absoluteVariantPath(asset.variants.preview!),
    );
    await expect(readFile(image!.absolutePath)).resolves.toEqual(
      imageVariant("preview").content,
    );
    await expect(
      lookupCardImage(
        "400",
        "http://netgrid.local/api/card-images/400?skin=de&variant=preview&collectionRevision=1&source=personal",
        { personalStore: new CardImageStore({ root }) },
      ),
    ).resolves.toMatchObject({
      kind: "localized_de",
      printingId: "onr_v1_188_ai-chief-financial-officer",
      relativePath: "rendered/full/onr_v1_188_ai-chief-financial-officer.webp",
    });
    await expect(
      lookupCardImage(
        String(imageFixtures.englishOnly.cardId),
        `http://netgrid.local/api/card-images/${imageFixtures.englishOnly.cardId}?skin=fr&variant=preview&collectionRevision=1&source=personal`,
        { personalStore: new CardImageStore({ root }) },
      ),
    ).resolves.toMatchObject({ kind: "personal", collectionRevision: 1 });
  });

  it("uses the English full face when a French image is unavailable", async () => {
    const personalStore = new CardImageStore({ root: await temporaryRoot() });
    const cardId = String(imageFixtures.englishOnly.cardId);
    const asset = imageFixtures.englishOnly.en;
    await expect(
      lookupCardImage(
        cardId,
        `http://netgrid.local/api/card-images/${cardId}?skin=fr&v=${asset.sha256}`,
        { personalStore },
      ),
    ).resolves.toMatchObject({
      relativePath: asset.file,
      contentHash: asset.sha256,
      versioned: true,
    });
  });

  it("does not mark a stale personal collection revision immutable", async () => {
    const root = await temporaryRoot();
    const store = new CardImageStore({ root });
    const asset = await store.putAssetVariants({
      variants: [imageVariant("master"), imageVariant("thumb")],
    });
    await store.applyBindings("personal", [
      {
        printingId: "onr_v1_188_ai-chief-financial-officer",
        assetHash: asset.assetHash,
      },
    ]);

    await expect(
      lookupCardImage(
        "400",
        "http://netgrid.local/api/card-images/400?variant=thumb&collectionRevision=0&source=personal",
        { personalStore: store },
      ),
    ).resolves.toMatchObject({
      kind: "personal",
      collectionRevision: 1,
      versioned: false,
    });
  });

  it("restores the previous image source after removing a personal binding", async () => {
    const root = await temporaryRoot();
    const store = new CardImageStore({ root });
    const asset = await store.putAssetVariants({
      variants: [imageVariant("master"), imageVariant("full")],
    });
    await store.applyBindings("personal", [
      { printingId: "simple_agenda", assetHash: asset.assetHash },
    ]);
    await store.removeBinding("personal", "simple_agenda");

    await expect(
      lookupCardImage("588", "http://netgrid.local/api/card-images/588", {
        personalStore: new CardImageStore({ root }),
      }),
    ).resolves.toMatchObject({ kind: "generated", mediaType: "image/webp" });
  });

  it("does not use the retired direct ONR directory without a personal binding", async () => {
    const root = await temporaryRoot();

    await expect(
      lookupCardImage("493", "http://netgrid.local/api/card-images/493", {
        personalStore: new CardImageStore({ root }),
      }),
    ).resolves.toMatchObject({
      kind: "generated",
      printingId: "onr_v1_281_accounts-receivable",
    });
    await expect(
      lookupCardImage(
        String(imageFixtures.withoutImages.cardId),
        `http://netgrid.local/api/card-images/${imageFixtures.withoutImages.cardId}`,
        { personalStore: new CardImageStore({ root }) },
      ),
    ).resolves.toBeNull();
  });
});

function imageVariant(kind: "master" | "thumb" | "preview" | "full") {
  return {
    kind,
    content: Buffer.from(`personal-${kind}`),
    mediaType: "image/webp" as const,
    width: 100,
    height: 140,
  };
}

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "netgrid-card-lookup-"));
  temporaryRoots.push(root);
  return root;
}

async function personalFace(printingId: string): Promise<CardImageStore> {
  const store = new CardImageStore({ root: await temporaryRoot() });
  const asset = await store.putAssetVariants({
    variants: [
      imageVariant("master"),
      imageVariant("full"),
      imageVariant("thumb"),
      imageVariant("preview"),
    ],
  });
  await store.applyBindings("personal", [
    { printingId, assetHash: asset.assetHash },
  ]);
  return store;
}
