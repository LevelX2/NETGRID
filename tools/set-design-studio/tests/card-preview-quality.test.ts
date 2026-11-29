import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  cardPreviewBytes,
  cardPreviewCatalog,
} from "../src/card-preview-assets.ts";
import { cardPreviewFixture, previewPng } from "./card-preview-fixture.ts";

test("zweisprachige vollständige Kartenproben trennen Satzbefund und Entwurfsbindung", (t) => {
  const f = cardPreviewFixture(t),
    catalog = cardPreviewCatalog(f.directory);
  assert.equal(catalog.status, "rendered");
  assert.equal(catalog.setRevision, 8);
  assert.deepEqual(
    catalog.records.map((record) => record.locale),
    ["de", "en"],
  );
  assert.equal(catalog.records[0]!.layout.belowProfileMinimum, true);
  assert.equal(catalog.records[1]!.layout.belowProfileMinimum, false);
  for (const record of catalog.records) {
    assert.equal(Object.hasOwn(record, "checks"), false);
    assert.equal(Object.hasOwn(record, "games"), false);
    assert.equal(Object.hasOwn(record, "file"), false);
    assert.deepEqual(
      cardPreviewBytes(f.directory, record.id, record.sha256),
      f.bytes,
    );
  }
});
test("noch nicht gerenderter Stand und neue Proben werden ohne DB-Revision frisch gelesen", (t) => {
  const f = cardPreviewFixture(t);
  rmSync(f.file);
  assert.deepEqual(cardPreviewCatalog(f.directory).records, []);
  assert.equal(cardPreviewCatalog(f.directory).status, "not_rendered");
  f.writeManifest();
  assert.equal(cardPreviewCatalog(f.directory).records.length, 2);
  f.manifest.records[0]!.title = "Neuer Satzstand";
  f.writeManifest();
  assert.equal(
    cardPreviewCatalog(f.directory).records[0]!.title,
    "Neuer Satzstand",
  );
});
for (const [label, mutate] of [
  [
    "falsche Sprache",
    (r: Record<string, unknown>) => {
      r.locale = "en";
    },
  ],
  [
    "unvollständiger Regeltext",
    (r: Record<string, unknown>) => {
      r.completeRules = false;
    },
  ],
  [
    "fremder Kartenpfad",
    (r: Record<string, unknown>) => {
      r.file = "../outside.png";
    },
  ],
  [
    "anderes Kartenformat",
    (r: Record<string, unknown>) => {
      r.width = 1448;
    },
  ],
  [
    "verdeckter Kompaktsatzbefund",
    (r: Record<string, unknown>) => {
      (r.layout as Record<string, unknown>).belowProfileMinimum = false;
    },
  ],
] as const)
  test(`Kartenproben weisen ${label} sichtbar zurück`, (t) => {
    const f = cardPreviewFixture(t);
    mutate(f.manifest.records[0]!);
    f.writeManifest();
    assert.throws(() => cardPreviewCatalog(f.directory), {
      code: "CARD_PREVIEW_INVALID",
    });
  });
test("Bilddrift wird nach einer erfolgreichen Katalogprüfung erkannt", (t) => {
  const f = cardPreviewFixture(t);
  cardPreviewCatalog(f.directory);
  writeFileSync(
    path.join(f.directory, f.manifest.records[0]!.file),
    Buffer.from("changed"),
  );
  assert.throws(() => cardPreviewCatalog(f.directory), {
    code: "CARD_PREVIEW_HASH_MISMATCH",
  });
});
test("echte PNG-Abmessungen werden unabhängig von den Manifestwerten geprüft", (t) => {
  const f = cardPreviewFixture(t),
    bytes = previewPng(32, 32);
  for (const record of f.manifest.records) {
    record.sha256 = createHash("sha256").update(bytes).digest("hex");
    writeFileSync(path.join(f.directory, record.file), bytes);
  }
  f.writeManifest();
  assert.throws(() => cardPreviewCatalog(f.directory), {
    code: "CARD_PREVIEW_INVALID",
  });
});
test("falsche Bildadresse oder fehlende Sprache wird nicht durch eine andere Probe ersetzt", (t) => {
  const f = cardPreviewFixture(t);
  assert.throws(
    () => cardPreviewBytes(f.directory, "mw-r17-de", "0".repeat(64)),
    { code: "CARD_PREVIEW_HASH_MISMATCH" },
  );
  assert.throws(
    () => cardPreviewBytes(f.directory, "mw-r18-de", "0".repeat(64)),
    { code: "CARD_PREVIEW_NOT_FOUND" },
  );
});
