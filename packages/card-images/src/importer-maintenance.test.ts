import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRuntimeCardsById } from "@netgrid/catalog";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import {
  importCardImagesFromCsv,
  type CardImageImportProgress,
} from "./importer";
import { resolveCardImageInboxSource } from "./maintenance";
import { serializeCardImageMappingCsv } from "./csv";
import { CardImageStore } from "./store";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true })),
  );
});

describe("IMG08 importer progress and inbox confinement", () => {
  it("reports preparation and storage progress while binding an inbox image", async () => {
    const root = await temporaryRoot();
    const inboxRoot = path.join(root, "inbox");
    const mappingFile = path.join(inboxRoot, "mapping.csv");
    const imageFile = path.join(inboxRoot, "images", "afreet.png");
    await mkdir(path.dirname(imageFile), { recursive: true });
    await writeCardPng(imageFile);
    const decoyFile = path.join(root, "images", "afreet.png");
    await mkdir(path.dirname(decoyFile), { recursive: true });
    await writeCardPng(decoyFile, "#aabbcc");
    const card = afreet();
    await writeFile(
      mappingFile,
      serializeCardImageMappingCsv(
        [card],
        new Map([[card.printingId, { source: "images/afreet.png" }]]),
      ),
    );
    const store = new CardImageStore({ root: path.join(root, "store") });
    const progress: CardImageImportProgress[] = [];

    const report = await importCardImagesFromCsv({
      mappingFile,
      store,
      localSourceResolver: (source, mappingDirectory) =>
        resolveCardImageInboxSource(source, mappingDirectory, { inboxRoot }),
      onProgress: (event) => progress.push(event),
    });

    expect(report.summary.bound).toBe(1);
    expect(progress).toEqual([
      { phase: "preparing", completed: 0, total: 2 },
      {
        phase: "preparing",
        completed: 1,
        total: 2,
        printingId: card.printingId,
      },
      {
        phase: "storing",
        completed: 2,
        total: 2,
        printingId: card.printingId,
      },
    ]);
    const binding = await store.resolveBinding("personal", card.printingId);
    expect(binding).toMatchObject({ printingId: card.printingId });
    const asset = await store.readAsset(binding!.assetHash);
    const masterFile = store.absoluteVariantPath(asset.variants.master!);
    const expected = await sharp(await readFile(imageFile))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const actual = await sharp(await readFile(masterFile))
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(actual.info).toMatchObject({
      width: expected.info.width,
      height: expected.info.height,
      channels: expected.info.channels,
    });
    expect(actual.data.equals(expected.data)).toBe(true);
    expect(actual.data.equals(await sharp(await readFile(decoyFile)).raw().toBuffer())).toBe(
      false,
    );
  });

  it("rejects a CSV source outside the managed inbox before binding", async () => {
    const root = await temporaryRoot();
    const inboxRoot = path.join(root, "inbox");
    const mappingFile = path.join(inboxRoot, "mapping.csv");
    const outsideImage = path.join(root, "outside.png");
    await mkdir(inboxRoot, { recursive: true });
    await writeCardPng(outsideImage);
    const card = afreet();
    await writeFile(
      mappingFile,
      serializeCardImageMappingCsv(
        [card],
        new Map([[card.printingId, { source: outsideImage }]]),
      ),
    );
    const store = new CardImageStore({ root: path.join(root, "store") });

    await expect(
      importCardImagesFromCsv({
        mappingFile,
        store,
        localSourceResolver: (source, mappingDirectory) =>
          resolveCardImageInboxSource(source, mappingDirectory, { inboxRoot }),
      }),
    ).rejects.toMatchObject({ code: "inbox_entry_invalid" });
    await expect(
      store.resolveBinding("personal", card.printingId),
    ).resolves.toBeUndefined();
  });
});

function afreet() {
  return Object.values(createRuntimeCardsById()).find(
    (card) => card.printingId === "onr_v1_001_afreet",
  )!;
}

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "netgrid-img08-import-job-"));
  roots.push(root);
  return root;
}

async function writeCardPng(
  file: string,
  background = "#334455",
): Promise<void> {
  await sharp({
    create: { width: 300, height: 420, channels: 3, background },
  })
    .png()
    .toFile(file);
}
