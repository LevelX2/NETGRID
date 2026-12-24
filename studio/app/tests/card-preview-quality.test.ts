import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  cardPreviewBytes,
  cardPreviewCatalog,
} from "../src/card-preview-assets.ts";
import { cardPreviewFixture, previewPng } from "./card-preview-fixture.ts";

for (const ruleFont of [31.5, 36])
  test(`Kartenproben akzeptieren die aktuelle normale Satzgröße ${ruleFont} Pixel`, (t) => {
    const f = cardPreviewFixture(t);
    f.manifest.records[1]!.layout = {
      ruleFont,
      printedFontPt: ((ruleFont / 12) * 72) / 25.4,
      belowProfileMinimum: false,
    };
    f.writeManifest();
    assert.equal(
      cardPreviewCatalog(f.directory).records[1]!.layout.ruleFont,
      ruleFont,
    );
  });

test("Kartenproben weisen Satzgrößen oberhalb des aktuellen Rahmenmaximums zurück", (t) => {
  const f = cardPreviewFixture(t);
  f.manifest.records[1]!.layout = {
    ruleFont: 36.5,
    printedFontPt: ((36.5 / 12) * 72) / 25.4,
    belowProfileMinimum: false,
  };
  f.writeManifest();
  assert.throws(() => cardPreviewCatalog(f.directory), {
    code: "CARD_PREVIEW_INVALID",
  });
});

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

test("neue Zusatzkarten behalten ihre stabile Kennung in beiden Kartenproben", (t) => {
  const f = cardPreviewFixture(t);
  const slot = `${randomUUID()}-idea-${randomUUID()}`;
  for (const record of f.manifest.records) {
    record.id = `${slot}-${record.locale}`;
    record.cardId = `card:${slot}`;
    record.file = `${record.id}-${record.artifactHash.slice(0, 12)}.png`;
    writeFileSync(path.join(f.directory, record.file), f.bytes);
  }
  f.writeManifest();
  const catalog = cardPreviewCatalog(f.directory);
  assert.equal(catalog.records.length, 2);
  for (const record of catalog.records) {
    assert.equal(record.cardId, `card:${slot}`);
    assert.deepEqual(
      cardPreviewBytes(f.directory, record.id, record.sha256),
      f.bytes,
    );
  }
});

test("zusätzliche Karten erweitern 60 vorhandene Kartenproben ohne Verlust früherer Bildbindungen", (t) => {
  const f = cardPreviewFixture(t);
  const templates = [...f.manifest.records];
  f.manifest.records = Array.from({ length: 61 }, (_, index) => {
    const slot = `mw-r${String(index + 1).padStart(2, "0")}`;
    const revision = randomUUID();
    return templates.map((record) => ({
      ...record,
      id: `${slot}-${record.locale}`,
      cardId: `card:${slot}`,
      artifactRevisionId: revision,
      title: `${record.title} ${slot}`,
      file: `${slot}-${record.locale}-${record.artifactHash.slice(0, 12)}.png`,
    }));
  }).flat();
  for (const record of f.manifest.records)
    writeFileSync(path.join(f.directory, record.file), f.bytes);
  f.writeManifest();
  const catalog = cardPreviewCatalog(f.directory);
  assert.equal(catalog.records.length, 122);
  assert.deepEqual(
    catalog.records.map((record) => record.id).toSorted(),
    f.manifest.records.map((record) => record.id).toSorted(),
  );
  for (const expected of f.manifest.records) {
    const actual = catalog.records.find((record) => record.id === expected.id)!;
    assert.equal(actual.cardId, expected.cardId);
    assert.equal(actual.locale, expected.locale);
    assert.equal(actual.title, expected.title);
    assert.equal(actual.artifactRevisionId, expected.artifactRevisionId);
    assert.equal(actual.artifactHash, expected.artifactHash);
    assert.equal(actual.sha256, expected.sha256);
    assert.deepEqual(
      cardPreviewBytes(f.directory, expected.id, expected.sha256),
      f.bytes,
    );
  }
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
