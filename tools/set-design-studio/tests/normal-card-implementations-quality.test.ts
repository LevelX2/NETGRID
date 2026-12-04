import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { test } from "node:test";
import { normalCardImplementations } from "../src/normal-card-implementations.ts";
import { normalImplementationFixture } from "./normal-card-implementation-fixture.ts";

test("normale registrierte Codepräsenz benötigt weder eine externe Registry noch Prüf-/Spielarchive", (t) => {
  const f = normalImplementationFixture(t);
  const result = normalCardImplementations(f.repository, [f.revision]);
  assert.equal(result.records.length, 1);
  assert.deepEqual(result.records[0], {
    cardId: "card:mw-r17",
    artifactRevisionId: f.revision.id,
    artifactHash: f.revision.hash,
    cardDefinitionId: 625,
    setId: "maintenance-window",
    printingId: "maintenance_window_pilot_005_service-retainer",
    collectorNumber: "MW-R17",
    specPath: f.sourcePath,
    specSHA256: createHash("sha256").update(f.body).digest("hex"),
    matchesPrintedDraft: true,
    matchesStudioReference: true,
  });
  assert.equal(Object.hasOwn(result.records[0]!, "checks"), false);
  assert.equal(Object.hasOwn(result.records[0]!, "games"), false);
});

test("eine nicht registrierte Datei wird erst durch den aktuellen generierten Importindex sichtbar", (t) => {
  const f = normalImplementationFixture(t);
  writeFileSync(f.index, f.indexText([]));
  assert.deepEqual(
    normalCardImplementations(f.repository, [f.revision]).records,
    [],
  );
  writeFileSync(f.index, f.indexText());
  assert.equal(
    normalCardImplementations(f.repository, [f.revision]).records.length,
    1,
  );
});

test("die Studioquelle bindet den Kartenplatz unabhängig von der Sammlernummer", (t) => {
  const f = normalImplementationFixture(t);
  writeFileSync(
    f.file,
    f.body.replace('collectorNumber: "MW-R17"', 'collectorNumber: "688"'),
  );
  const record = normalCardImplementations(f.repository, [f.revision])
    .records[0]!;
  assert.equal(record.cardId, "card:mw-r17");
  assert.equal(record.matchesPrintedDraft, true);
});

test("eine zusätzliche Karte wird über ihre gespeicherte Studio-ID und den exakten Revisionshash erkannt", (t) => {
  const f = normalImplementationFixture(t);
  const slot = `${crypto.randomUUID()}-idea-${crypto.randomUUID()}`;
  const revision = {
    ...f.revision,
    artifactId: `card:${slot}`,
    content: { ...f.revision.content, slotId: slot },
  };
  writeFileSync(
    f.file,
    f.body
      .replace(
        `studio:card:mw-r17:${revision.hash}`,
        `studio:${revision.artifactId}:${revision.hash}`,
      )
      .replace('collectorNumber: "MW-R17"', 'collectorNumber: "688"'),
  );
  const record = normalCardImplementations(f.repository, [revision])
    .records[0]!;
  assert.equal(record.cardId, revision.artifactId);
  assert.equal(record.matchesPrintedDraft, true);
  assert.equal(record.matchesStudioReference, true);
});

test("Dateiänderungen werden auch bei gleicher Entwurfsrevision neu gelesen und als Abweichung angezeigt", (t) => {
  const f = normalImplementationFixture(t);
  const before = normalCardImplementations(f.repository, [f.revision])
    .records[0]!;
  writeFileSync(
    f.file,
    f.body.replace(
      'title: "A Few Good Clients"',
      'title: "Changed A Few Good Clients"',
    ),
  );
  const after = normalCardImplementations(f.repository, [f.revision])
    .records[0]!;
  assert.equal(after.artifactRevisionId, before.artifactRevisionId);
  assert.equal(after.artifactHash, before.artifactHash);
  assert.notEqual(after.specSHA256, before.specSHA256);
  assert.equal(after.matchesPrintedDraft, false);
});

test("Entwurfsnotizen und neue Herkunftshashes erfinden keine geänderten gedruckten Texte oder Prüfnachweise", (t) => {
  const f = normalImplementationFixture(t);
  const revision = { ...f.revision, hash: "f".repeat(64) };
  const result = normalCardImplementations(f.repository, [revision])
    .records[0]!;
  assert.equal(result.matchesPrintedDraft, true);
  assert.equal(result.matchesStudioReference, false);
});

for (const drift of [
  "definition",
  "duplicate",
  "path",
  "scope",
  "publication",
  "header",
  "studio",
] as const)
  test(`ungültige normale Registrierung wird sichtbar abgewiesen: ${drift}`, (t) => {
    const f = normalImplementationFixture(t);
    if (drift === "definition")
      writeFileSync(
        f.index,
        f.indexText([{ cardDefinitionId: 999, sourcePath: f.sourcePath }]),
      );
    if (drift === "duplicate")
      writeFileSync(
        f.index,
        f.indexText([
          { cardDefinitionId: 625, sourcePath: f.sourcePath },
          { cardDefinitionId: 625, sourcePath: f.sourcePath },
        ]),
      );
    if (drift === "path")
      writeFileSync(
        f.index,
        f.indexText([
          {
            cardDefinitionId: 625,
            sourcePath:
              "packages/cards/src/specs/maintenance-window/../../private.card-spec.ts",
          },
        ]),
      );
    if (drift === "scope")
      writeFileSync(
        f.file,
        f.body.replace('setId: "maintenance-window"', 'setId: "testset"'),
      );
    if (drift === "publication")
      writeFileSync(
        f.file,
        f.body.replace('status: "active"', 'status: "disabled"'),
      );
    if (drift === "header")
      writeFileSync(
        f.file,
        f.body.replace("installCost: 4", "installCost: missingValue"),
      );
    if (drift === "studio")
      writeFileSync(
        f.file,
        f.body.replace(
          `studio:card:mw-r17:${f.revision.hash}`,
          "studio:unbound",
        ),
      );
    assert.throws(() => normalCardImplementations(f.repository, [f.revision]));
  });
