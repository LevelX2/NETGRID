import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  chrysalidImageLanguages,
  normalCardImageImplementations,
  normalCardImplementations,
  registeredSetPrintings,
} from "../src/normal-card-implementations.ts";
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

test("Falsch klassifizierte Studiofreigabe nennt Quellenart und Karte statt eines Drucktextfehlers", (t) => {
  const f = normalImplementationFixture(t);
  writeFileSync(
    f.file,
    f.body.replaceAll('source: "project_ruling"', 'source: "card_text"'),
  );
  assert.throws(
    () => normalCardImplementations(f.repository, [f.revision]),
    (error) => {
      assert.equal(
        (error as { code: string }).code,
        "PRODUCTION_STUDIO_REFERENCE_INVALID",
      );
      assert.match((error as Error).message, /source: "project_ruling"/);
      assert.ok((error as Error).message.includes(f.sourcePath));
      assert.ok(
        (error as Error).message.includes(
          `studio:card:mw-r17:${f.revision.hash}`,
        ),
      );
      return true;
    },
  );
});

test("Originalimport und Studio-Karte teilen ein registriertes Zusatzset ohne fremde Setbindung", (t) => {
  const f = normalImplementationFixture(t);
  const studioPath =
    "packages/cards/src/specs/chrysalid-matrix/cm_c015_mother-hen.card-spec.ts";
  const originalPath =
    "packages/cards/src/specs/chrysalid-matrix/cm_c023_accounting-firewall.card-spec.ts";
  const studio = f.body
    .replaceAll('"maintenance-window"', '"chrysalid-matrix"')
    .replace("cardDefinitionId(625)", "cardDefinitionId(1015)")
    .replaceAll("MW-R17", "CM-C015");
  const original = studio
    .replace("cardDefinitionId(1015)", "cardDefinitionId(1023)")
    .replaceAll("studio:", "original:")
    .replaceAll("CM-C015", "CM-C023")
    .replaceAll(
      "maintenance_window_pilot_005_service-retainer",
      "chrysalid_matrix_cm-c023",
    );
  mkdirSync(path.dirname(path.join(f.repository, studioPath)), {
    recursive: true,
  });
  writeFileSync(path.join(f.repository, studioPath), studio);
  writeFileSync(path.join(f.repository, originalPath), original);
  writeFileSync(
    f.index,
    f.indexText([
      { cardDefinitionId: 1015, sourcePath: studioPath },
      { cardDefinitionId: 1023, sourcePath: originalPath },
    ]),
  );
  const records = normalCardImplementations(f.repository, [f.revision], {
    kind: "set",
    setId: "chrysalid-matrix",
  }).records;
  assert.equal(records.length, 1);
  assert.equal(records[0]!.setId, "chrysalid-matrix");
  assert.equal(records[0]!.cardDefinitionId, 1015);
  assert.deepEqual(
    registeredSetPrintings(f.repository, "chrysalid-matrix").map(
      (card) => card.definitionId,
    ),
    [1015, 1023],
  );
  assert.deepEqual(
    normalCardImplementations(f.repository, [f.revision]).records,
    [],
  );
  const illustration = {
    ...f.revision,
    source: "card-spec" as const,
    artifactId: "card:cm-c023",
    printingId: "chrysalid_matrix_cm-c023",
  };
  const imageBindings = normalCardImageImplementations(
    f.repository,
    [f.revision, illustration],
    "chrysalid-matrix",
  );
  assert.deepEqual(
    imageBindings.map(({ source, cardDefinitionId }) => [source, cardDefinitionId]),
    [["studio", 1015], ["card-spec", 1023]],
  );
  assert.equal(imageBindings[1]?.specSHA256, createHash("sha256").update(original).digest("hex"));
  assert.throws(
    () => normalCardImageImplementations(
      f.repository,
      [{ ...illustration, printingId: imageBindings[0]!.printingId }],
      "chrysalid-matrix",
    ),
    /Fehlende CardSpec-Bildbindung für card:cm-c023/,
  );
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
  const sourceFor = (hash: string) => f.body
      .replace(
        `studio:card:mw-r17:${revision.hash}`,
        `studio:${revision.artifactId}:${hash}`,
      )
      .replace('collectorNumber: "MW-R17"', 'collectorNumber: "688"');
  const staleHash = revision.hash === "a".repeat(64) ? "b".repeat(64) : "a".repeat(64);
  writeFileSync(f.file, sourceFor(staleHash));
  const stale = normalCardImplementations(f.repository, [revision]).records[0]!;
  assert.equal(stale.cardId, revision.artifactId);
  assert.equal(stale.matchesPrintedDraft, true);
  assert.equal(stale.matchesStudioReference, false);

  const approvedSource = sourceFor(revision.hash);
  writeFileSync(f.file, approvedSource);
  const record = normalCardImplementations(f.repository, [revision])
    .records[0]!;
  assert.equal(record.cardId, revision.artifactId);
  assert.equal(record.artifactHash, revision.hash);
  assert.equal(record.specSHA256, createHash("sha256").update(approvedSource).digest("hex"));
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

test("Chrysalid-Vollkarten folgen der Bildfamilie unabhängig von zusätzlichen Übersetzungen", (t) => {
  const { repository } = normalImplementationFixture(t);
  const manifest = path.join(repository, "scripts/card-image-manifests.json");
  mkdirSync(path.dirname(manifest), { recursive: true });
  const write = (languages: string[]) =>
    writeFileSync(manifest, JSON.stringify({
      families: [{ id: "chrysalid-matrix", languages }],
    }));
  write(["de", "en"]);
  assert.deepEqual(chrysalidImageLanguages(repository), ["de", "en"]);
  write(["de", "en", "fr"]);
  assert.deepEqual(chrysalidImageLanguages(repository), ["de", "en"]);
  write(["de", "fr"]);
  assert.throws(() => chrysalidImageLanguages(repository), /German and English/);
});
