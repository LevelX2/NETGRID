import { mkdtemp, mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import sharp from "sharp";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { describe, expect, it } from "vitest";
import {
  CardImageInboxError,
  inventoryCardImageCollection,
  inventoryCardImageInbox,
  resolveCardImageInboxEntry,
  writeCardImageInboxMapping,
  writeCardImageInboxPackageFile,
  writeCardImageInboxPackageArchive,
} from "./maintenance";
import { CARD_IMAGE_PACK_MANIFEST_FILE } from "./packs";
import { CardImageStore } from "./store";

describe("IMG08 managed card image maintenance inbox", () => {
  it("creates an empty inbox and exposes only relative entries", async () => {
    const inboxRoot = await temporaryRoot();
    const inventory = await inventoryCardImageInbox({ inboxRoot });

    expect(inventory).toEqual({
      schemaVersion: "netgrid-card-image-inbox-v1",
      entries: [],
    });
  });

  it("classifies mappings, images and package directories without absolute paths", async () => {
    const inboxRoot = await temporaryRoot();
    await mkdir(path.join(inboxRoot, "originalset", "images"), {
      recursive: true,
    });
    await writeFile(path.join(inboxRoot, "originalset", "mapping.csv"), "x");
    await writeFile(
      path.join(inboxRoot, "originalset", "images", "a.png"),
      "png",
    );
    await writeFile(
      path.join(inboxRoot, "originalset", CARD_IMAGE_PACK_MANIFEST_FILE),
      "{}",
    );

    const inventory = await inventoryCardImageInbox({ inboxRoot });

    expect(inventory.entries).toEqual(
      expect.arrayContaining([
        {
          relativePath: "originalset",
          kind: "directory",
          usage: "pack",
        },
        expect.objectContaining({
          relativePath: "originalset/mapping.csv",
          kind: "file",
          usage: "mapping",
        }),
        expect.objectContaining({
          relativePath: "originalset/images/a.png",
          kind: "file",
          usage: "image",
        }),
      ]),
    );
    expect(JSON.stringify(inventory)).not.toContain(inboxRoot);
  });

  it("resolves only existing regular entries below the inbox root", async () => {
    const inboxRoot = await temporaryRoot();
    await mkdir(path.join(inboxRoot, "mappings"), { recursive: true });
    await writeFile(path.join(inboxRoot, "mappings", "cards.csv"), "x");

    await expect(
      resolveCardImageInboxEntry("mappings/cards.csv", "file", { inboxRoot }),
    ).resolves.toBe(path.join(inboxRoot, "mappings", "cards.csv"));
    await expect(
      resolveCardImageInboxEntry("../outside.csv", "file", { inboxRoot }),
    ).rejects.toMatchObject({ code: "inbox_entry_invalid" });
    await expect(
      resolveCardImageInboxEntry("mappings", "file", { inboxRoot }),
    ).rejects.toMatchObject({ code: "inbox_entry_type_invalid" });
  });

  it("stores a selected CSV under a safe relative inbox path", async () => {
    const inboxRoot = await temporaryRoot();
    const uploaded = await writeCardImageInboxMapping(
      "eigene-bilder.csv",
      "# Hinweis\naktiv;printingId;setId;sammlernummer;seite;titel;quelle;sha256\n",
      { inboxRoot },
    );

    expect(uploaded).toMatchObject({
      relativePath: "mappings/eigene-bilder.csv",
      usage: "mapping",
    });
    await expect(
      readFile(path.join(inboxRoot, uploaded.relativePath), "utf8"),
    ).resolves.toContain("aktiv;printingId");
    await expect(
      writeCardImageInboxMapping("../escape.csv", "x", { inboxRoot }),
    ).rejects.toMatchObject({ code: "inbox_mapping_invalid" });
    await expect(
      writeCardImageInboxMapping("eigene-bilder.csv", "x", { inboxRoot }),
    ).rejects.toMatchObject({ code: "inbox_mapping_exists" });
  });

  it("accepts only bounded IMG07 package files and recognizes the manifest last", async () => {
    const inboxRoot = await temporaryRoot();
    await writeCardImageInboxPackageFile(
      "upload-classic",
      "mapping.csv",
      Buffer.from("mapping"),
      { inboxRoot },
    );
    await writeCardImageInboxPackageFile(
      "upload-classic",
      "images/onr_classic_001_data-fort-remapping.png",
      Buffer.from("png"),
      { inboxRoot },
    );
    expect(
      (await inventoryCardImageInbox({ inboxRoot })).entries.find(
        (entry) => entry.relativePath === "uploads/upload-classic",
      ),
    ).toMatchObject({ usage: "directory" });

    await writeCardImageInboxPackageFile(
      "upload-classic",
      CARD_IMAGE_PACK_MANIFEST_FILE,
      Buffer.from("{}"),
      { inboxRoot },
    );
    expect(
      (await inventoryCardImageInbox({ inboxRoot })).entries.find(
        (entry) => entry.relativePath === "uploads/upload-classic",
      ),
    ).toMatchObject({ usage: "pack" });
    await expect(
      writeCardImageInboxPackageFile(
        "upload-classic",
        "private.txt",
        Buffer.from("x"),
        { inboxRoot },
      ),
    ).rejects.toMatchObject({ code: "inbox_upload_invalid" });
  });

  it("streams ZIP packages atomically into the inbox and classifies them", async () => {
    const inboxRoot = await temporaryRoot();
    const uploaded = await writeCardImageInboxPackageArchive(
      "classic.zip",
      Readable.from([Buffer.from("zip-content")]),
      { inboxRoot },
    );

    expect(uploaded).toEqual({
      relativePath: "archives/classic.zip",
      kind: "file",
      usage: "pack-archive",
      bytes: 11,
    });
    expect(
      (await inventoryCardImageInbox({ inboxRoot })).entries,
    ).toContainEqual(uploaded);
    await expect(
      writeCardImageInboxPackageArchive(
        "classic.zip",
        Readable.from([Buffer.from("again")]),
        { inboxRoot },
      ),
    ).rejects.toMatchObject({ code: "inbox_upload_exists" });
  });

  it("removes partial ZIP uploads that exceed the streamed byte limit", async () => {
    const inboxRoot = await temporaryRoot();
    await expect(
      writeCardImageInboxPackageArchive(
        "too-large.zip",
        Readable.from([Buffer.from("1234"), Buffer.from("5678")]),
        { inboxRoot, maximumBytes: 6 },
      ),
    ).rejects.toMatchObject({ code: "inbox_upload_too_large" });

    expect((await inventoryCardImageInbox({ inboxRoot })).entries).toEqual([
      { relativePath: "archives", kind: "directory", usage: "directory" },
    ]);
  });

  it("rejects symlink entries fail-closed when the platform permits creating one", async () => {
    const inboxRoot = await temporaryRoot();
    const outsideRoot = await temporaryRoot();
    await writeFile(path.join(outsideRoot, "outside.csv"), "x");
    try {
      await symlink(
        path.join(outsideRoot, "outside.csv"),
        path.join(inboxRoot, "linked.csv"),
        "file",
      );
    } catch {
      return;
    }

    await expect(inventoryCardImageInbox({ inboxRoot })).rejects.toBeInstanceOf(
      CardImageInboxError,
    );
  });
});

describe("IMG08 card image collection inventory", () => {
  it("reports the catalog profile totals and current bindings", async () => {
    const store = new CardImageStore({ root: await temporaryRoot() });
    const empty = await inventoryCardImageCollection({ store });

    const cards = Object.values(createRuntimeCardsById());
    expect(empty.sets).toHaveLength(new Set(cards.map((c) => c.setId)).size);
    for (const entry of empty.sets) {
      const inSet = cards.filter((c) => c.setId === entry.setId);
      expect(entry).toMatchObject({
        displayName: inSet[0]!.setName,
        total: inSet.length,
        bound: 0,
        missing: inSet.length,
      });
      expect(entry.missingPrintingIds).toEqual(
        inSet.map((c) => c.printingId).sort((a, b) => a.localeCompare(b)),
      );
    }

    const selectedSet = empty.sets.find(
      (entry) => entry.missingPrintingIds.length > 1,
    )!;
    const firstPrintingId = selectedSet.missingPrintingIds[0]!;
    const asset = await store.putMasterAsset({
      content: await sharp({
        create: { width: 10, height: 10, channels: 3, background: "#258" },
      })
        .png()
        .toBuffer(),
      mediaType: "image/png",
      width: 10,
      height: 10,
    });
    await store.applyBindings("personal", [
      { printingId: firstPrintingId, assetHash: asset.assetHash },
      { printingId: "private-unknown-printing", assetHash: asset.assetHash },
    ]);

    const bound = await inventoryCardImageCollection({ store });
    const updatedSet = bound.sets.find(
      (entry) => entry.setId === selectedSet.setId,
    );
    expect(updatedSet).toMatchObject({
      bound: 1,
      missing: selectedSet.total - 1,
      missingPrintingIds: cards
        .filter(
          (card) =>
            card.setId === selectedSet.setId &&
            card.printingId !== firstPrintingId,
        )
        .map((card) => card.printingId)
        .sort((a, b) => a.localeCompare(b)),
    });
    for (const other of empty.sets.filter(
      (entry) => entry.setId !== selectedSet.setId,
    )) {
      expect(bound.sets.find((entry) => entry.setId === other.setId)).toEqual(
        other,
      );
    }
    expect(bound.totalBindings).toBe(2);
    expect(bound.unknownBindings).toBe(1);
  });
});

async function temporaryRoot(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), "netgrid-img08-maintenance-"));
}
