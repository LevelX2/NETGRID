import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRuntimeCardsById, type CatalogCard } from "@netgrid/catalog";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCardImageMappingCsv, serializeCardImageMappingCsv } from "./csv";
import { HttpsImageImportError } from "./https-import";
import { importCardImagesFromCsv } from "./importer";
import { CardImageStore } from "./store";
import {
  createCurrentCardImageMappingTemplate,
  currentCardImageTemplateCards,
} from "./template";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("card image CSV workflow", () => {
  it("generates every current printing exactly once in stable order", () => {
    const cards = currentCardImageTemplateCards();
    const allCards = Object.values(createRuntimeCardsById());
    expect(cards).toHaveLength(allCards.length);
    expect(cards.map((card) => card.printingId).sort()).toEqual(
      allCards.map((card) => card.printingId).sort(),
    );
    expect(new Set(cards.map((card) => card.printingId)).size).toBe(
      cards.length,
    );
    const template = createCurrentCardImageMappingTemplate();
    const rows = parseCardImageMappingCsv(template, allCards);
    expect(rows.map((row) => row.printingId)).toEqual(
      cards.map((card) => card.printingId),
    );
    expect(rows.every((row) => !row.enabled && row.source === "")).toBe(true);
    expect(template).toMatch(/^\uFEFF# NETGRID-Kartenbild-Zuordnung/);
    expect(template).toContain(
      "# HTTPS-Quelle: direkte https://-URL zu einer PNG-, JPEG- oder WebP-Datei.",
    );
    expect(template).toContain(
      "# randzuschnittPx: optional links,oben,rechts,unten in Pixeln",
    );
    expect(template).toContain("\r\naktiv;printingId;");
  });

  it("round-trips quoted catalog values and rejects duplicate rows", () => {
    const card = fixtureCard({ title: 'Quote; "Runner"' });
    const csv = serializeCardImageMappingCsv([card]);
    const rows = parseCardImageMappingCsv(csv, [card]);
    expect(rows[0]).toMatchObject({
      enabled: false,
      printingId: card.printingId,
      title: card.title,
    });
    const dataRow = csv.split("\r\n").find((line) => line.startsWith("nein;"));
    expect(dataRow).toBeDefined();
    const duplicate = `${csv.trimEnd()}\r\n${dataRow}\r\n`;
    expect(() => parseCardImageMappingCsv(duplicate, [card])).toThrowError(
      expect.objectContaining({ code: "csv_duplicate_printing_id" }),
    );
  });

  it("ignores explanatory comment rows before and inside the mapping table", () => {
    const card = fixtureCard();
    const csv = serializeCardImageMappingCsv([card]).replace(
      `nein;${card.printingId}`,
      `# Diese zusätzliche Notiz wird ignoriert.\r\nnein;${card.printingId}`,
    );

    expect(parseCardImageMappingCsv(csv, [card])).toHaveLength(1);
  });

  it("parses an optional source-pixel crop and keeps mappings without the optional column valid", () => {
    const card = fixtureCard();
    const csv = serializeCardImageMappingCsv(
      [card],
      new Map([
        [
          card.printingId,
          {
            source: "card.jpg",
            cropPixels: { left: 40, top: 35, right: 40, bottom: 35 },
          },
        ],
      ]),
    );
    expect(parseCardImageMappingCsv(csv, [card])[0]).toMatchObject({
      cropPixels: { left: 40, top: 35, right: 40, bottom: 35 },
    });

    const withoutCropColumn = csv
      .split("\r\n")
      .map((line) => {
        if (line.includes(";randzuschnittPx"))
          return line.replace(";randzuschnittPx", "");
        if (line.startsWith("ja;") || line.startsWith("nein;"))
          return line.slice(0, line.lastIndexOf(";"));
        return line;
      })
      .join("\r\n");
    expect(
      parseCardImageMappingCsv(withoutCropColumn, [card])[0],
    ).not.toHaveProperty("cropPixels");
    expect(() =>
      parseCardImageMappingCsv(csv.replaceAll("40,35,40,35", "40,ungültig"), [
        card,
      ]),
    ).toThrowError(expect.objectContaining({ code: "csv_crop_invalid" }));
  });

  it("dry-runs without writing blobs or bindings and then imports locally", async () => {
    const root = await temporaryDirectory("netgrid-card-import-");
    const store = new CardImageStore({ root: path.join(root, "store") });
    const card = fixtureCard();
    await writePng(path.join(root, "card.png"), 609, 855, "#224466");
    const mapping = path.join(root, "mapping.csv");
    await writeFile(mapping, activeCsv([{ card, source: "card.png" }]), "utf8");

    const dryRun = await importCardImagesFromCsv({
      mappingFile: mapping,
      store,
      cards: [card],
      dryRun: true,
      now: () => new Date("2026-08-19T11:00:00.000Z"),
    });
    expect(dryRun.summary.bound).toBe(1);
    expect(dryRun.results[0]).toMatchObject({
      sourceMediaType: "image/png",
      sourceWidth: 609,
      sourceHeight: 855,
      mediaType: "image/webp",
      width: 609,
      height: 855,
    });
    expect((await store.readCollection("personal")).bindings).toEqual({});
    await expect(
      store.readAsset(dryRun.results[0]!.assetHash),
    ).rejects.toMatchObject({
      code: "asset_not_found",
    });

    const imported = await importCardImagesFromCsv({
      mappingFile: mapping,
      store,
      cards: [card],
    });
    expect(imported.summary.bound).toBe(1);
    const binding = await store.resolveBinding("personal", card.printingId);
    expect(binding).toMatchObject({
      assetHash: imported.results[0]!.assetHash,
    });
    const asset = await store.readAsset(binding!.assetHash);
    expect(Object.keys(asset.variants).sort()).toEqual([
      "full",
      "master",
      "preview",
      "thumb",
    ]);
  });

  it("applies the CSV pixel crop to imported variants", async () => {
    const root = await temporaryDirectory("netgrid-card-import-crop-");
    const card = fixtureCard();
    await writePng(path.join(root, "card.png"), 750, 1050, "#b6bcbc");
    const mapping = path.join(root, "mapping.csv");
    await writeFile(
      mapping,
      activeCsv([
        {
          card,
          source: "card.png",
          cropPixels: { left: 40, top: 35, right: 40, bottom: 35 },
        },
      ]),
      "utf8",
    );

    const report = await importCardImagesFromCsv({
      mappingFile: mapping,
      cards: [card],
      dryRun: true,
    });
    expect(report.results[0]).toMatchObject({
      sourceWidth: 750,
      sourceHeight: 1050,
      width: 670,
      height: 980,
    });
    await writeFile(
      mapping,
      activeCsv([
        {
          card,
          source: "card.png",
          cropPixels: { left: 400, top: 0, right: 400, bottom: 0 },
        },
      ]),
      "utf8",
    );
    await expect(
      importCardImagesFromCsv({
        mappingFile: mapping,
        cards: [card],
        dryRun: true,
      }),
    ).rejects.toMatchObject({
      code: "source_image_crop_invalid",
      printingId: card.printingId,
    });
  });

  it("does not activate any row when one selected source is invalid", async () => {
    const root = await temporaryDirectory("netgrid-card-import-atomic-");
    const store = new CardImageStore({ root: path.join(root, "store") });
    const first = fixtureCard();
    const second = fixtureCard({
      catalogCardId: 2,
      printingId: "onr_v1_002_second",
      collectorNumber: "2",
      title: "Second",
    });
    await writePng(path.join(root, "first.png"), 609, 855, "#224466");
    const mapping = path.join(root, "mapping.csv");
    await writeFile(
      mapping,
      activeCsv([
        { card: first, source: "first.png" },
        { card: second, source: "missing.png" },
      ]),
      "utf8",
    );

    await expect(
      importCardImagesFromCsv({
        mappingFile: mapping,
        store,
        cards: [first, second],
      }),
    ).rejects.toMatchObject({ code: "source_file_missing" });
    expect((await store.readCollection("personal")).bindings).toEqual({});
  });

  it("rejects remote sources during the local-only phase", async () => {
    const root = await temporaryDirectory("netgrid-card-import-remote-");
    const card = fixtureCard();
    const mapping = path.join(root, "mapping.csv");
    await writeFile(
      mapping,
      activeCsv([{ card, source: "https://example.test/card.png" }]),
      "utf8",
    );

    await expect(
      importCardImagesFromCsv({
        mappingFile: mapping,
        store: new CardImageStore({ root: path.join(root, "store") }),
        cards: [card],
      }),
    ).rejects.toMatchObject({ code: "source_remote_not_allowed" });
  });

  it("downloads HTTPS only in the explicit mode with rights confirmation", async () => {
    const root = await temporaryDirectory("netgrid-card-import-https-");
    const card = fixtureCard();
    const mapping = path.join(root, "mapping.csv");
    await writeFile(
      mapping,
      activeCsv([{ card, source: "https://images.example/card.png" }]),
      "utf8",
    );
    const content = await sharp({
      create: { width: 609, height: 855, channels: 3, background: "#335577" },
    })
      .png()
      .toBuffer();
    const sourceHash = createHash("sha256").update(content).digest("hex");
    const httpsDownloader = vi.fn(async () => ({
      content,
      sourceFileName: "card.png",
      sourceHash,
      mediaType: "image/png" as const,
    }));
    const store = new CardImageStore({ root: path.join(root, "store") });

    await expect(
      importCardImagesFromCsv({
        mappingFile: mapping,
        store,
        cards: [card],
        allowHttpsSources: true,
        httpsDownloader,
      }),
    ).rejects.toMatchObject({ code: "source_rights_confirmation_required" });
    expect(httpsDownloader).not.toHaveBeenCalled();

    const report = await importCardImagesFromCsv({
      mappingFile: mapping,
      store,
      cards: [card],
      allowHttpsSources: true,
      rightsConfirmed: true,
      httpsDownloader,
    });
    expect(report.summary.bound).toBe(1);
    expect(report.results[0]).toMatchObject({
      sourceFileName: "card.png",
      bytes: content.byteLength,
    });
    expect(httpsDownloader).toHaveBeenCalledOnce();
    expect(httpsDownloader).toHaveBeenCalledWith(
      "https://images.example/card.png",
    );
  });

  it("binds HTTPS transport failures to the affected printing", async () => {
    const root = await temporaryDirectory("netgrid-card-import-https-error-");
    const card = fixtureCard();
    const mapping = path.join(root, "mapping.csv");
    await writeFile(
      mapping,
      activeCsv([{ card, source: "https://images.example/card.png" }]),
      "utf8",
    );

    await expect(
      importCardImagesFromCsv({
        mappingFile: mapping,
        store: new CardImageStore({ root: path.join(root, "store") }),
        cards: [card],
        allowHttpsSources: true,
        rightsConfirmed: true,
        httpsDownloader: async () => {
          throw new HttpsImageImportError(
            "source_connect_timeout",
            "HTTPS-Bildquelle überschritt das Verbindungszeitlimit.",
          );
        },
      }),
    ).rejects.toMatchObject({
      code: "source_connect_timeout",
      printingId: card.printingId,
      message: expect.stringContaining(card.printingId),
    });
  });

  it("checks an expected SHA-256 before activating a downloaded image", async () => {
    const root = await temporaryDirectory("netgrid-card-import-https-hash-");
    const card = fixtureCard();
    const mapping = path.join(root, "mapping.csv");
    await writeFile(
      mapping,
      activeCsv([
        {
          card,
          source: "https://images.example/card.png",
          expectedSha256: "0".repeat(64),
        },
      ]),
      "utf8",
    );
    const content = await sharp({
      create: { width: 609, height: 855, channels: 3, background: "#335577" },
    })
      .png()
      .toBuffer();
    const store = new CardImageStore({ root: path.join(root, "store") });
    await expect(
      importCardImagesFromCsv({
        mappingFile: mapping,
        store,
        cards: [card],
        allowHttpsSources: true,
        rightsConfirmed: true,
        httpsDownloader: async () => ({
          content,
          sourceFileName: "card.png",
          sourceHash: createHash("sha256").update(content).digest("hex"),
          mediaType: "image/png",
        }),
      }),
    ).rejects.toMatchObject({ code: "source_hash_mismatch" });
    expect((await store.readCollection("personal")).bindings).toEqual({});
  });
});

function fixtureCard(overrides: Partial<CatalogCard> = {}): CatalogCard {
  const base = Object.values(createRuntimeCardsById())[0]!;
  return {
    ...base,
    catalogCardId: 1,
    printingId: "onr_v1_001_fixture",
    setId: "originalset-v1",
    collectorNumber: "1",
    side: "runner",
    title: "Fixture",
    ...overrides,
  };
}

function activeCsv(
  entries: readonly {
    card: CatalogCard;
    source: string;
    expectedSha256?: string;
    cropPixels?: { left: number; top: number; right: number; bottom: number };
  }[],
): string {
  const cards = entries.map((entry) => entry.card);
  const sourceByPrintingId = new Map(
    entries.map((entry) => [entry.card.printingId, entry.source]),
  );
  const lines = serializeCardImageMappingCsv(cards).split("\r\n");
  return lines
    .map((line) => {
      if (
        !line ||
        line.replace(/^\uFEFF/, "").startsWith("#") ||
        line.startsWith("aktiv;")
      )
        return line;
      const printingId = line.split(";")[1]!;
      const source = sourceByPrintingId.get(printingId)!;
      const fields = line.split(";");
      fields[0] = "ja";
      fields[6] = source;
      fields[7] =
        entries.find((entry) => entry.card.printingId === printingId)
          ?.expectedSha256 ?? "";
      const crop = entries.find(
        (entry) => entry.card.printingId === printingId,
      )?.cropPixels;
      fields[8] = crop
        ? [crop.left, crop.top, crop.right, crop.bottom].join(",")
        : "";
      return fields.join(";");
    })
    .join("\r\n");
}

async function writePng(
  file: string,
  width: number,
  height: number,
  background: string,
): Promise<void> {
  await sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toFile(file);
}

async function temporaryDirectory(prefix: string): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), prefix));
  temporaryDirectories.push(directory);
  return directory;
}
