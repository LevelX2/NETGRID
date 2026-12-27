import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRuntimeCardsById, type CatalogCard } from "@netgrid/catalog";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { parseCardImageMappingCsv, serializeCardImageMappingCsv } from "./csv";
import { createCardImagePackArchive } from "./pack-archive";
import {
  CARD_IMAGE_PACK_IMPORTER_VERSION,
  CARD_IMAGE_PACK_MANIFEST_FILE,
  PRIVATE_CARD_IMAGE_PACK_PROFILES,
  __cardImagePackTestOnly,
  cardImagePackProfiles,
  privateCardImagePackProfile,
  createPrivateCardImagePackTemplate,
  type CardImagePackManifest,
  type CardImagePackProgress,
  type PrivateCardImagePackProfile,
} from "./packs";
import { CardImageStore } from "./store";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("private card image packs", () => {
  it("covers every catalog set with a complete template", () => {
    const cards = Object.values(createRuntimeCardsById());
    expect(
      new Set(
        Object.values(PRIVATE_CARD_IMAGE_PACK_PROFILES).map((p) => p.setId),
      ),
    ).toEqual(new Set(cards.map((c) => c.setId)));
    for (const profile of Object.values(PRIVATE_CARD_IMAGE_PACK_PROFILES)) {
      const template = createPrivateCardImagePackTemplate(
        profile.profileId,
        cards,
      );
      const rows = parseCardImageMappingCsv(template, cards);
      expect(rows).toHaveLength(profile.expectedCardCount);
      expect(new Set(rows.map((r) => r.printingId))).toEqual(
        new Set(
          cards
            .filter((c) => c.setId === profile.setId)
            .map((c) => c.printingId),
        ),
      );
      expect(rows.every((row) => row.setId === profile.setId)).toBe(true);
      expect(rows.every((row) => !row.enabled)).toBe(true);
    }
    expect(privateCardImagePackProfile("originalset").setId).toBe(
      "originalset-v1",
    );
    expect(() => privateCardImagePackProfile("constructor")).toThrow();
    for (const setId of ["../invalid", "all", "nul"]) {
      expect(() => cardImagePackProfiles([{ ...cards[0]!, setId }])).toThrow();
    }
  });

  it("packs lossless, oriented WebP sources and defers the crop to import", async () => {
    const fixture = await packFixture();
    const originals = await Promise.all(
      fixture.imageFiles.map((file) => readFile(file)),
    );
    const built = await buildFixturePack(fixture);
    for (const [i, entry] of built.manifest.entries.entries()) {
      expect(entry.relativePath).toBe(`images/${entry.printingId}.webp`);
      const image = await readFile(
        path.join(built.outputDirectory, entry.relativePath),
      );
      expect(entry).toMatchObject({
        mediaType: "image/webp",
        bytes: image.length,
        sourceSha256: createHash("sha256").update(image).digest("hex"),
      });
      expect(image.toString("ascii", 12, 16)).toBe("VP8L");
      const expected = await sharp(originals[i]!).rotate().raw().toBuffer();
      expect((await sharp(image).raw().toBuffer()).equals(expected)).toBe(true);
      expect(await sharp(image).metadata()).toMatchObject({
        width: 300,
        height: 420,
      });
      expect(
        (await readFile(fixture.imageFiles[i]!)).equals(originals[i]!),
      ).toBe(true);
    }
  });

  it("checks input hashes against the original bytes before encoding", async () => {
    const fixture = await packFixture();
    await writeFile(fixture.imageFiles[0]!, "changed");
    await expect(buildFixturePack(fixture)).rejects.toMatchObject({
      code: "pack_source_hash_mismatch",
    });
  });

  it("builds a self-contained local pack and imports it through the atomic core", async () => {
    const fixture = await packFixture();
    const buildProgress: CardImagePackProgress[] = [];
    const built = await buildFixturePack(fixture, false, {
      onProgress: (progress) => buildProgress.push(progress),
    });
    expect(built.manifest).toMatchObject({
      schemaVersion: "netgrid-card-image-pack-v1",
      minimumImporterVersion: CARD_IMAGE_PACK_IMPORTER_VERSION,
      profileId: "classic",
      setId: fixture.profile.setId,
      cardCount: 2,
    });
    expect(built.manifest.entries).toHaveLength(2);
    expect(
      built.manifest.entries.map((entry) => entry.printingId).sort(),
    ).toEqual(fixture.cards.map((card) => card.printingId).sort());
    for (const [index, card] of fixture.cards.entries()) {
      const entry = built.manifest.entries.find(
        (row) => row.printingId === card.printingId,
      )!;
      const packed = await readFile(
        path.join(built.outputDirectory, entry.relativePath),
      );
      expect(entry.bytes).toBe(packed.length);
      expect(entry.sourceSha256).toBe(
        createHash("sha256").update(packed).digest("hex"),
      );
      const expected = await sharp(fixture.imageFiles[index]!)
        .rotate()
        .raw()
        .toBuffer();
      expect((await sharp(packed).raw().toBuffer()).equals(expected)).toBe(true);
    }
    expect(built.manifest.entries[0]?.cropPixels).toEqual({
      left: 10,
      top: 10,
      right: 10,
      bottom: 10,
    });
    expect(buildProgress).toEqual([
      { phase: "building", completed: 0, total: 2 },
      {
        phase: "building",
        completed: 1,
        total: 2,
        printingId: fixture.cards[0]!.printingId,
      },
      {
        phase: "building",
        completed: 2,
        total: 2,
        printingId: fixture.cards[1]!.printingId,
      },
    ]);
    const bundledMapping = await readFile(
      path.join(built.outputDirectory, "mapping.csv"),
      "utf8",
    );
    expect(parseCardImageMappingCsv(bundledMapping, fixture.cards)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          enabled: true,
          expectedSha256: expect.any(String),
          cropPixels: expect.objectContaining({ left: 10, top: 10 }),
        }),
      ]),
    );

    const store = new CardImageStore({
      root: path.join(fixture.root, "store"),
    });
    const previewProgress: CardImagePackProgress[] = [];
    const previewed = await __cardImagePackTestOnly.importCardImagePack(
      { profile: fixture.profile, cards: fixture.cards },
      built.manifest,
      built.outputDirectory,
      {
        packDirectory: built.outputDirectory,
        store,
        collectionId: "personal",
        dryRun: true,
        onProgress: (progress) => previewProgress.push(progress),
      },
    );
    expect(previewed.importReport.dryRun).toBe(true);
    expect(
      Object.keys((await store.readCollection("personal")).bindings),
    ).toHaveLength(0);
    expect([
      ...new Set(previewProgress.map((progress) => progress.phase)),
    ]).toEqual(["validating", "preparing"]);
    expect(
      previewProgress.every(
        (progress) => progress.total === fixture.cards.length,
      ),
    ).toBe(true);
    expect(previewProgress.at(-1)).toEqual({
      phase: "preparing",
      completed: 2,
      total: 2,
      printingId: fixture.cards[1]!.printingId,
    });

    const importProgress: CardImagePackProgress[] = [];
    const imported = await __cardImagePackTestOnly.importCardImagePack(
      { profile: fixture.profile, cards: fixture.cards },
      built.manifest,
      built.outputDirectory,
      {
        packDirectory: built.outputDirectory,
        store,
        collectionId: "personal",
        onProgress: (progress) => importProgress.push(progress),
      },
    );
    expect(imported.importReport.summary.bound).toBe(2);
    await expectExactImportedImages(fixture, store);
    expect(importProgress[0]).toEqual({
      phase: "validating",
      completed: 0,
      total: 2,
    });
    expect(importProgress.at(-1)).toEqual({
      phase: "storing",
      completed: 2,
      total: 2,
      printingId: fixture.cards[1]!.printingId,
    });
  });

  it("builds and imports the same package through a ZIP transport envelope", async () => {
    const fixture = await packFixture();
    const progress: CardImagePackProgress[] = [];
    const built = await __cardImagePackTestOnly.buildCardImagePackZip(
      { profile: fixture.profile, cards: fixture.cards },
      {
        mappingFile: fixture.mappingFile,
        buildRoot: path.join(fixture.root, "zip-build"),
        replace: false,
        now: () => new Date("2026-08-20T00:00:00.000Z"),
        onProgress: (event) => progress.push(event),
      },
    );
    expect(path.basename(built.outputFile)).toBe(
      "netgrid-private-test-images.zip",
    );
    expect(progress.some((event) => event.phase === "archiving")).toBe(true);

    const store = new CardImageStore({
      root: path.join(fixture.root, "zip-store"),
    });
    const stagingRoot = path.join(fixture.root, "zip-staging");
    const imported = await __cardImagePackTestOnly.importCardImagePackZip(
      { profile: fixture.profile, cards: fixture.cards },
      built.outputFile,
      stagingRoot,
      {
        archiveFile: built.outputFile,
        store,
        collectionId: "personal",
      },
    );
    expect(imported.importReport.summary.bound).toBe(2);
    await expectExactImportedImages(fixture, store);
    await expect(readdir(stagingRoot)).resolves.toEqual([]);

    await expect(
      __cardImagePackTestOnly.buildCardImagePackZip(
        { profile: fixture.profile, cards: fixture.cards },
        {
          mappingFile: fixture.mappingFile,
          buildRoot: path.join(fixture.root, "zip-build"),
          replace: false,
          now: () => new Date("2026-08-20T00:00:00.000Z"),
        },
      ),
    ).rejects.toMatchObject({ code: "pack_output_exists" });
  });

  it("rejects ZIP image files not declared by the package manifest", async () => {
    const fixture = await packFixture();
    const built = await buildFixturePack(fixture);
    await writeFile(
      path.join(built.outputDirectory, "images", "undeclared.png"),
      "extra",
    );
    const archiveFile = path.join(fixture.root, "extra.zip");
    await createCardImagePackArchive({
      sourceDirectory: built.outputDirectory,
      targetFile: archiveFile,
      mtime: new Date("2026-08-20T00:00:00.000Z"),
    });
    const stagingRoot = path.join(fixture.root, "extra-staging");

    await expect(
      __cardImagePackTestOnly.importCardImagePackZip(
        { profile: fixture.profile, cards: fixture.cards },
        archiveFile,
        stagingRoot,
        { archiveFile, dryRun: true },
      ),
    ).rejects.toMatchObject({ code: "pack_archive_invalid" });
    await expect(readdir(stagingRoot)).resolves.toEqual([]);
  });

  it("uses the caller-provided local source resolver for package builds", async () => {
    const fixture = await packFixture();
    const resolved: string[] = [];
    await buildFixturePack(fixture, false, {
      localSourceResolver: async (source, _mappingDirectory, printingId) => {
        resolved.push(`${printingId}:${source}`);
        return source;
      },
    });
    expect(resolved).toEqual(
      fixture.cards.map(
        (card, index) => `${card.printingId}:${fixture.imageFiles[index]}`,
      ),
    );
  });

  it("rejects incomplete and remote builder mappings before creating output", async () => {
    const fixture = await packFixture();
    const incomplete = serializeCardImageMappingCsv(
      fixture.cards,
      new Map([
        [fixture.cards[0]!.printingId, { source: fixture.imageFiles[0]! }],
      ]),
    );
    await writeFile(fixture.mappingFile, incomplete, "utf8");
    await expect(buildFixturePack(fixture)).rejects.toMatchObject({
      code: "pack_mapping_incomplete",
    });

    await writeFile(
      fixture.mappingFile,
      serializeCardImageMappingCsv(
        fixture.cards,
        new Map(
          fixture.cards.map((card) => [
            card.printingId,
            { source: "https://images.example/card.png" },
          ]),
        ),
      ),
      "utf8",
    );
    await expect(buildFixturePack(fixture)).rejects.toMatchObject({
      code: "pack_source_remote_forbidden",
    });
  });

  it("rejects tampered image bytes without activating any binding", async () => {
    const fixture = await packFixture();
    const built = await buildFixturePack(fixture);
    const first = built.manifest.entries[0]!;
    const packedFile = path.join(
      built.outputDirectory,
      ...first.relativePath.split("/"),
    );
    const tampered = await readFile(packedFile);
    // Keep path, byte count and file count identical; change only content.
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 1;
    expect(tampered.byteLength).toBe(first.bytes);
    await writeFile(packedFile, tampered);
    const store = new CardImageStore({
      root: path.join(fixture.root, "store"),
    });
    await expect(
      __cardImagePackTestOnly.importCardImagePack(
        { profile: fixture.profile, cards: fixture.cards },
        built.manifest,
        built.outputDirectory,
        { packDirectory: built.outputDirectory, store },
      ),
    ).rejects.toMatchObject({ code: "pack_file_hash_mismatch" });
    expect((await store.readCollection("personal")).bindings).toEqual({});
  });

  it("rejects a newer importer requirement and unsafe manifest paths", async () => {
    const fixture = await packFixture();
    const built = await buildFixturePack(fixture);
    await expect(
      __cardImagePackTestOnly.importCardImagePack(
        { profile: fixture.profile, cards: fixture.cards },
        {
          ...built.manifest,
          minimumImporterVersion: CARD_IMAGE_PACK_IMPORTER_VERSION + 1,
        },
        built.outputDirectory,
        { packDirectory: built.outputDirectory },
      ),
    ).rejects.toMatchObject({ code: "pack_importer_too_old" });
    await expect(
      __cardImagePackTestOnly.importCardImagePack(
        { profile: fixture.profile, cards: fixture.cards },
        { ...built.manifest, minimumImporterVersion: 1 },
        built.outputDirectory,
        { packDirectory: built.outputDirectory },
      ),
    ).rejects.toMatchObject({ code: "pack_manifest_invalid" });

    const unsafe: CardImagePackManifest = {
      ...built.manifest,
      entries: built.manifest.entries.map((entry, index) =>
        index === 0 ? { ...entry, relativePath: "../escape.png" } : entry,
      ),
    };
    await expect(
      __cardImagePackTestOnly.importCardImagePack(
        { profile: fixture.profile, cards: fixture.cards },
        unsafe,
        built.outputDirectory,
        { packDirectory: built.outputDirectory },
      ),
    ).rejects.toMatchObject({ code: "pack_manifest_invalid" });
  });

  it("does not overwrite an existing build unless replace is explicit", async () => {
    const fixture = await packFixture();
    const first = await buildFixturePack(fixture);
    await expect(buildFixturePack(fixture)).rejects.toMatchObject({
      code: "pack_output_exists",
    });
    const replaced = await buildFixturePack(fixture, true);
    expect(replaced.outputDirectory).toBe(first.outputDirectory);
    expect(
      JSON.parse(
        await readFile(
          path.join(replaced.outputDirectory, CARD_IMAGE_PACK_MANIFEST_FILE),
          "utf8",
        ),
      ),
    ).toMatchObject({ packId: fixture.profile.packId, cardCount: 2 });
  });
});

async function packFixture() {
  const root = await mkdtemp(path.join(tmpdir(), "netgrid-private-pack-"));
  temporaryDirectories.push(root);
  const cards = [
    fixtureCard({
      catalogCardId: 1,
      printingId: "onr_pack_001_one",
      collectorNumber: "1",
      title: "Pack One",
    }),
    fixtureCard({
      catalogCardId: 2,
      printingId: "onr_pack_002_two",
      collectorNumber: "2",
      title: "Pack Two",
    }),
  ];
  const profile: PrivateCardImagePackProfile = {
    profileId: "classic",
    packId: "netgrid-private-test-images",
    displayName: "NETGRID private Testbilder",
    setId: "fixture-set",
    expectedCardCount: 2,
  };
  const imageFiles = [path.join(root, "one.png"), path.join(root, "two.jpg")];
  await sharp({
    create: { width: 300, height: 420, channels: 3, background: "#123456" },
  })
    .png()
    .toFile(imageFiles[0]!);
  await sharp({
    create: { width: 420, height: 300, channels: 3, background: "#654321" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toFile(imageFiles[1]!);
  const hashes = await Promise.all(
    imageFiles.map(async (file) =>
      createHash("sha256")
        .update(await readFile(file))
        .digest("hex"),
    ),
  );
  const mappingFile = path.join(root, "mapping.csv");
  await writeFile(
    mappingFile,
    serializeCardImageMappingCsv(
      cards,
      new Map(
        cards.map((card, index) => [
          card.printingId,
          {
            source: imageFiles[index]!,
            expectedSha256: hashes[index]!,
            ...(index === 0
              ? {
                  cropPixels: { left: 10, top: 10, right: 10, bottom: 10 },
                }
              : {}),
          },
        ]),
      ),
    ),
    "utf8",
  );
  return { root, cards, profile, imageFiles, mappingFile };
}

async function expectExactImportedImages(
  fixture: Awaited<ReturnType<typeof packFixture>>,
  store: CardImageStore,
): Promise<void> {
  const { bindings } = await store.readCollection("personal");
  expect(Object.keys(bindings).sort()).toEqual(
    fixture.cards.map((card) => card.printingId).sort(),
  );
  for (const [index, card] of fixture.cards.entries()) {
    const source = sharp(fixture.imageFiles[index]!).rotate();
    // The fixture requests a 10-pixel crop on all four sides only for card one.
    if (index === 0)
      source.extract({ left: 10, top: 10, width: 280, height: 400 });
    const expected = await source.raw().toBuffer({ resolveWithObject: true });
    const asset = await store.readAsset(bindings[card.printingId]!.assetHash);
    const actual = await sharp(
      await readFile(store.absoluteVariantPath(asset.variants.master!)),
    )
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(actual.info).toMatchObject({
      width: expected.info.width,
      height: expected.info.height,
      channels: expected.info.channels,
    });
    expect(actual.data.equals(expected.data), card.printingId).toBe(true);
  }
}

async function buildFixturePack(
  fixture: Awaited<ReturnType<typeof packFixture>>,
  replace = false,
  options: {
    localSourceResolver?: (
      source: string,
      mappingDirectory: string,
      printingId: string,
    ) => Promise<string>;
    onProgress?: (progress: CardImagePackProgress) => void;
  } = {},
) {
  return __cardImagePackTestOnly.buildCardImagePack(
    { profile: fixture.profile, cards: fixture.cards },
    {
      mappingFile: fixture.mappingFile,
      buildRoot: path.join(fixture.root, "build"),
      replace,
      now: () => new Date("2026-08-19T15:00:00.000Z"),
      ...options,
    },
  );
}

function fixtureCard(overrides: Partial<CatalogCard>): CatalogCard {
  const base = Object.values(createRuntimeCardsById())[0]!;
  return {
    ...base,
    setId: "fixture-set",
    side: "runner",
    ...overrides,
  };
}
