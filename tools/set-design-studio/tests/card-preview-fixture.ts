import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { TestContext } from "node:test";
import { crc32, deflateSync } from "node:zlib";

export function previewPng(width = 756, height = 1056) {
  function chunk(kind: string, data: Buffer) {
    const result = Buffer.alloc(data.length + 12);
    result.writeUInt32BE(data.length);
    result.write(kind, 4);
    data.copy(result, 8);
    result.writeUInt32BE(
      crc32(result.subarray(4, data.length + 8)),
      data.length + 8,
    );
    return result;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc((width * 4 + 1) * height))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
export function cardPreviewFixture(t: TestContext) {
  const directory = mkdtempSync(path.join(tmpdir(), "netgrid-card-preview-"));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  const bytes = previewPng();
  const records = (["de", "en"] as const).map((locale) => ({
    id: `mw-r17-${locale}`,
    cardId: "card:mw-r17",
    artifactRevisionId: randomUUID(),
    artifactHash: "1".repeat(64),
    locale,
    title: locale === "de" ? "Servicepauschale" : "Service Retainer",
    frameFamily: "resource",
    file: `mw-r17-${locale}-${"1".repeat(12)}.png`,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    width: 756,
    height: 1056,
    completeRules: true,
    layout: {
      ruleFont: locale === "de" ? 14 : 31,
      printedFontPt: (((locale === "de" ? 14 : 31) / 12) * 72) / 25.4,
      belowProfileMinimum: locale === "de",
    },
  }));
  const manifest = {
    schemaVersion: "netgrid.set-design-card-previews.v1",
    setId: "maintenance-window",
    setRevision: 8,
    physicalSizeMm: { width: 63, height: 88 },
    records,
  };
  const file = path.join(directory, "manifest.json");
  const writeManifest = () => writeFileSync(file, JSON.stringify(manifest));
  for (const record of records)
    writeFileSync(path.join(directory, record.file), bytes);
  writeManifest();
  return { directory, manifest, writeManifest, bytes, file };
}
