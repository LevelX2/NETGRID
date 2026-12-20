import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import {
  parseCardImageMappingRows,
  type CardImageCropPixels,
} from "@netgrid/card-images/csv";
import { catalogPrintings, sets, ImportFailure } from "./catalog";
import type { PackFiles } from "./pack-files";

const extensions = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
type Entry = {
  printingId: string;
  relativePath: string;
  mediaType: keyof typeof extensions;
  sourceSha256: string;
  bytes: number;
  cropPixels?: CardImageCropPixels;
};
function digest(data: Uint8Array) {
  return bytesToHex(sha256(data));
}
function valid(ok: unknown): asserts ok {
  if (!ok) throw new ImportFailure("invalid");
}
export async function validatePackage(files: PackFiles) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  async function text(name: string) {
    const source = files.get(name);
    valid(source);
    return decoder.decode(await source.read());
  }
  const manifest = JSON.parse(await text("netgrid-card-image-pack.json"));
  const set = sets.find((x) => x.id === manifest?.setId);
  if (!set) throw new ImportFailure("unsupported");
  const keys = catalogPrintings(set.id);
  const entries: Entry[] = manifest.entries;
  valid(
    manifest.schemaVersion === "netgrid-card-image-pack-v1" &&
      [1, 2].includes(manifest.minimumImporterVersion) &&
      manifest.profileId === set.profile &&
      manifest.packId === "netgrid-private-" + set.profile + "-images" &&
      manifest.displayName === "NETGRID private Bilder – " + set.name &&
      typeof manifest.createdAt === "string" &&
      Number.isFinite(Date.parse(manifest.createdAt)) &&
      keys.length &&
      manifest.cardCount === keys.length &&
      Array.isArray(entries) &&
      entries.length === keys.length &&
      files.size === keys.length + 2 &&
      manifest.catalogFingerprint ===
        digest(new TextEncoder().encode([set.id, ...keys, ""].join("\n"))),
  );
  const ids = new Set(keys);
  const rows = parseCardImageMappingRows(await text("mapping.csv"), (row) =>
    valid(row.setId === set.id && ids.has(row.printingId)),
  );
  valid(rows.length === keys.length);
  const byId = new Map(rows.map((row) => [row.printingId, row]));
  const cards = entries.map((entry, i) => {
    const key = keys[i]!,
      row = byId.get(key);
    valid(
      row?.enabled &&
        entry.printingId === key &&
        Object.hasOwn(extensions, entry.mediaType) &&
        entry.relativePath ===
          "images/" + key + "." + extensions[entry.mediaType] &&
        entry.relativePath === row.source &&
        typeof entry.sourceSha256 === "string" &&
        entry.sourceSha256 === row.expectedSha256 &&
        /^[0-9a-f]{64}$/.test(entry.sourceSha256),
    );
    const source = files.get(entry.relativePath);
    valid(source && source.size === entry.bytes);
    const crop = row.cropPixels;
    if (crop) {
      valid(
        manifest.minimumImporterVersion === 2 &&
          entry.cropPixels &&
          (["top", "right", "bottom", "left"] as const).every(
            (k) => crop[k] === entry.cropPixels![k],
          ),
      );
    } else valid(entry.cropPixels === undefined);
    return {
      key,
      crop,
      format: extensions[entry.mediaType],
      async read() {
        const bytes = await source.read();
        if (
          bytes.length !== entry.bytes ||
          digest(bytes) !== entry.sourceSha256
        )
          throw new ImportFailure("integrity");
        return new Blob([bytes], { type: entry.mediaType });
      },
    };
  });
  return { id: set.id, cards };
}
