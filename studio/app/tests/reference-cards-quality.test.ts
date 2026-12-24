import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import {
  loadCardReferences,
  selectCardReferences,
  referenceMetadataForInput,
  resolveReferenceMetadata,
  type CardReferenceCorpus,
  type ReferenceCardType,
  type ReferenceSide,
} from "../src/reference-cards.ts";
import type { SourceBundle } from "../src/sources.ts";

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

test("AgentInput-Provenanz referenziert Wiederholungen und rekonstruiert den vollständigen nativen Audit bytegleich", (t) => {
  const f = fixture(t);
  f.add("Bound Wall");
  f.add("Bound Program", "runner", "program");
  const selection = selectCardReferences(loadCardReferences(f.bundle), {
    targetSlots: [],
    textSources: Array.from({ length: 60 }, (_, index) => ({
      label:
        `project.artifacts:${index}:` +
        "vollständige-quellenbindung-".repeat(5) +
        ".designNotes",
      text: "Compare Bound Wall and Bound Program.",
    })),
  });
  const before = JSON.stringify(selection);
  const { index: _index, cards, ...audit } = selection;
  const metadata = referenceMetadataForInput(selection);
  assert.equal(metadata.schemaVersion, "printed-card-reference-input-v2");
  assert.deepEqual(metadata.coverage.sources, {
    field: "referenceCardFacts",
    member: "source",
  });
  assert.deepStrictEqual(resolveReferenceMetadata(metadata, cards), audit);
  assert.equal(
    JSON.stringify(resolveReferenceMetadata(metadata, cards)),
    JSON.stringify(audit),
  );
  assert.equal(JSON.stringify(selection), before);
  assert.notEqual(
    metadata.criteria.textSources,
    selection.criteria.textSources,
  );
  assert.ok(Object.isFrozen(metadata.coverage.sources));
  assert.ok(
    JSON.stringify(metadata).length < JSON.stringify(audit).length * 0.7,
  );
  assert.equal(cards.length, 2);
});

test("Ungültige Metadatenverweise scheitern sichtbar statt andere Quellen einzusetzen", (t) => {
  const f = fixture(t);
  f.add("Bound Wall");
  const selection = selectCardReferences(loadCardReferences(f.bundle), {
    targetSlots: [],
    textSources: [{ label: "first", text: "Bound Wall" }],
  });
  const metadata = referenceMetadataForInput(selection);
  for (const invalid of [-1, 1, 0.5, NaN, Number.MAX_SAFE_INTEGER]) {
    const changed: any = structuredClone(metadata);
    changed.criteria.literalTitleMatches[0].sourceIndices = [invalid];
    assert.throws(() => resolveReferenceMetadata(changed, selection.cards), {
      code: "REFERENCE_CARDS_INPUT_METADATA_BINDING",
    });
  }
  const duplicate: any = structuredClone(metadata);
  duplicate.criteria.literalTitleMatches[0].sourceIndices = [0, 0];
  assert.throws(() => resolveReferenceMetadata(duplicate, selection.cards), {
    code: "REFERENCE_CARDS_INPUT_METADATA_BINDING",
  });
  const foreign: any = structuredClone(metadata);
  foreign.coverage.sources.field = "unprovidedFacts";
  assert.throws(() => resolveReferenceMetadata(foreign, selection.cards), {
    code: "REFERENCE_CARDS_INPUT_METADATA_BINDING",
  });
  assert.throws(() => resolveReferenceMetadata(metadata, []), {
    code: "REFERENCE_CARDS_INPUT_METADATA_BINDING",
  });
  const missingLabel: any = structuredClone(selection);
  missingLabel.criteria.literalTitleMatches[0].labels = ["not-bound"];
  assert.throws(() => referenceMetadataForInput(missingLabel), {
    code: "REFERENCE_CARDS_INPUT_METADATA_BINDING",
  });
  const missingSource: any = structuredClone(selection);
  missingSource.coverage.sources = [];
  assert.throws(() => referenceMetadataForInput(missingSource), {
    code: "REFERENCE_CARDS_INPUT_METADATA_BINDING",
  });
});
type Bound = Pick<SourceBundle, "repository" | "titles" | "manifest">;
function cardSource(
  title: string,
  side: ReferenceSide = "corp",
  cardType: ReferenceCardType = "ice",
): string {
  return `
import { cardDefinitionId, type CardSpec } from "../../index";
throw new Error("THIS CARDSPEC MUST NEVER EXECUTE");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {cardDefinitionId: cardDefinitionId(1), title:${JSON.stringify(title)},side:${JSON.stringify(side)},cardType:${JSON.stringify(cardType)}},
  text:{schemaVersion:"canonical-card-text-v1",rulesText:"End the run.\\nPay 2 credits.",subtitle:"Printed subtitle",flavorText:"Printed English flavor.",reminderText:"Printed reminder.",localizations:{de:{title:"Nicht die kanonische Quelle",rulesText:"Deutsche Abweichung wird hier nicht genommen."}}},
  rules:{schemaVersion:"card-rules-v1",references:[{source:"card_text",reference:"fixture-card"}]},
  engine:{schemaVersion:"card-mechanical-spec-v1",characteristics:{
    faction:"neutral",subtypes:["wall"],numeric:{installCost:null,memoryCost:null,rezCost:4,trashCost:null,advancementRequirement:null,agendaPoints:null},
    playCost:{kind:"fixed",credits:4},strength:{kind:"fixed",value:3}
  },unique:{kind:"unique_by_title",controller:${JSON.stringify(side)}}},
  printings:[{schemaVersion:"printing-spec-v1",printingId:"fixture-card",setId:"originalset-v1",collectorNumber:"001",rarity:"common"}],
  publication:{schemaVersion:"card-publication-v1",status:"active"}
} satisfies CardSpec;
`;
}
function fixture(t: TestContext) {
  const repository = mkdtempSync(
    path.join(tmpdir(), "netgrid-card-references-"),
  );
  const bundle: Bound = { repository, titles: [], manifest: [] };
  t.after(() => {
    assert.equal(
      path.dirname(path.resolve(repository)),
      path.resolve(tmpdir()),
    );
    rmSync(path.resolve(repository), { recursive: true });
  });
  function add(
    title: string,
    side: ReferenceSide = "corp",
    cardType: ReferenceCardType = "ice",
    options: { set?: string; body?: string; crlf?: boolean } = {},
  ) {
    const relative = `packages/cards/src/specs/${options.set ?? "originalset-v1"}/card-${bundle.titles.length + 1}.card-spec.ts`;
    const file = path.join(repository, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    const body = options.body ?? cardSource(title, side, cardType);
    writeFileSync(
      file,
      options.crlf ? body.replace(/\n/g, "\r\n") : body,
      "utf8",
    );
    bundle.titles.push({ title, sourcePath: relative });
    bundle.manifest.push({ path: relative, hash: hash(body) });
    return { relative, file, body };
  }
  return { repository, bundle, add };
}
function corpus(t: TestContext): CardReferenceCorpus {
  const f = fixture(t);
  f.add("Wall");
  f.add("Data Wall");
  f.add("Data Wall 2.0");
  f.add("Money Agenda", "corp", "agenda");
  f.add("Shield", "runner", "program");
  return loadCardReferences(f.bundle);
}

test("AST liest ausschließlich kanonisches Englisch und exakt gedruckte Characteristics, ohne die CardSpec auszuführen", (t) => {
  const f = fixture(t);
  const source = f.add("Verified Wall");
  const value = loadCardReferences(f.bundle);
  assert.equal(value.cards.length, 1);
  const card = value.cards[0]!;
  assert.equal(card.title, "Verified Wall");
  assert.equal(card.side, "corp");
  assert.equal(card.cardType, "ice");
  assert.deepEqual(card.english.rulesText, {
    kind: "literal",
    value: "End the run.\nPay 2 credits.",
  });
  assert.deepEqual(card.english.subtitle, {
    kind: "literal",
    value: "Printed subtitle",
  });
  assert.deepEqual(card.english.flavorText, {
    kind: "literal",
    value: "Printed English flavor.",
  });
  assert.equal(card.characteristics.kind, "source_excerpt");
  assert.equal(card.characteristics.section, "engine.characteristics");
  assert.equal(card.characteristics.literal, true);
  assert.match(card.characteristics.source, /rezCost:4/);
  assert.match(
    card.characteristics.source,
    /strength:\{kind:"fixed",value:3\}/,
  );
  assert.equal(source.body.includes(card.characteristics.source), true);
  assert.ok(card.characteristics.line > 1);
  assert.equal(card.source.hash, hash(source.body));
  assert.equal(card.source.path, source.relative);
  assert.match(card.unique!.source, /unique_by_title/);
  assert.match(card.ruleReferences.source, /fixture-card/);
  assert.match(card.printings.source, /rarity:"common"/);
  assert.deepEqual(card.unresolvedFields, []);
  assert.equal(
    JSON.stringify(value.index).includes("End the run"),
    false,
    "Der kompakte Index behauptet keinen vollständigen Regeltext.",
  );
});

test("CRLF-Dateien binden denselben LF-normalisierten SHA256 und exakten LF-SourceExcerpt", (t) => {
  const f = fixture(t);
  const source = f.add("Line Bound Wall", "corp", "ice", { crlf: true });
  const value = loadCardReferences(f.bundle);
  assert.equal(value.cards[0]!.source.hash, hash(source.body));
  assert.equal(value.cards[0]!.characteristics.source.includes("\r"), false);
  assert.notEqual(hash(readFileSync(source.file, "utf8")), hash(source.body));
});

test("Ein abweichender Manifesthash darf keine neuere Datei als gebundene Fachquelle einschleusen", (t) => {
  const f = fixture(t);
  const source = f.add("Changed Wall");
  writeFileSync(source.file, source.body.replace("rezCost:4", "rezCost:5"));
  assert.throws(() => loadCardReferences(f.bundle), {
    code: "REFERENCE_CARDS_SOURCE_DRIFT",
  });
});

test("Titelregistry und Manifest binden denselben vollständigen CardSpec-Bereich statt still Teilquellen zu verlieren", (t) => {
  const f = fixture(t);
  f.add("Bound Wall");
  f.add("Missing Wall");
  const noManifest = structuredClone(f.bundle);
  noManifest.manifest.pop();
  assert.throws(() => loadCardReferences(noManifest), {
    code: "REFERENCE_CARDS_MANIFEST_SCOPE_MISMATCH",
  });
  const noRegistry = structuredClone(f.bundle);
  noRegistry.titles.pop();
  assert.throws(() => loadCardReferences(noRegistry), {
    code: "REFERENCE_CARDS_MANIFEST_SCOPE_MISMATCH",
  });
  const duplicate = structuredClone(f.bundle);
  duplicate.manifest.push({ ...duplicate.manifest[0]! });
  assert.throws(() => loadCardReferences(duplicate), {
    code: "REFERENCE_CARDS_MANIFEST_INVALID",
  });
});

test("Derselbe Pfad mit geändertem Titel ist keine neue Identität derselben Quelle", (t) => {
  const f = fixture(t);
  f.add("Real Wall");
  f.bundle.titles[0]!.title = "Different Wall";
  assert.throws(() => loadCardReferences(f.bundle), {
    code: "REFERENCE_CARDS_TITLE_DRIFT",
  });
});

test("Testset und System werden ausdrücklich ausgeschlossen, weitere echte Pakete brauchen keine Zähl- oder Namensheuristik", (t) => {
  const f = fixture(t);
  f.add("Old Wall");
  f.add("Future Program", "runner", "program", { set: "future-package" });
  f.add("Test Fixture", "corp", "ice", {
    set: "testset",
    body: "throw new Error('intentionally invalid reference source');",
  });
  f.add("System Event", "runner", "event", {
    set: "system",
    body: "not a printed card spec",
  });
  const value = loadCardReferences(f.bundle);
  assert.deepEqual(value.cards.map((card) => card.title).sort(), [
    "Future Program",
    "Old Wall",
  ]);
  assert.equal(value.scope.excludedSources.length, 2);
  assert.equal(value.index.length, 2);
});

for (const missing of ["rulesText", "characteristics", "rezCost"] as const)
  test(`Fehlendes Pflichtfeld ${missing} wird nicht als leer oder null geraten`, (t) => {
    const f = fixture(t);
    let body = cardSource("Incomplete Wall");
    body =
      missing === "rulesText"
        ? body.replace('rulesText:"End the run.\\nPay 2 credits.",', "")
        : missing === "characteristics"
          ? body.replace("characteristics:", "not_characteristics:")
          : body.replace("rezCost:4,", "");
    f.add("Incomplete Wall", "corp", "ice", { body });
    assert.throws(() => loadCardReferences(f.bundle), {
      code: "REFERENCE_CARDS_FIELD_MISSING",
    });
  });

test("Genuin leerer gedruckter Regeltext bleibt leer und fehlender optionaler Text bleibt ausdrücklich null", (t) => {
  const f = fixture(t);
  const body = cardSource("Blank Agenda", "corp", "agenda")
    .replace('rulesText:"End the run.\\nPay 2 credits."', 'rulesText:""')
    .replace(
      ',subtitle:"Printed subtitle",flavorText:"Printed English flavor.",reminderText:"Printed reminder."',
      "",
    );
  f.add("Blank Agenda", "corp", "agenda", { body });
  const card = loadCardReferences(f.bundle).cards[0]!;
  assert.deepEqual(card.english.rulesText, { kind: "literal", value: "" });
  assert.equal(card.english.subtitle, null);
  assert.equal(card.english.flavorText, null);
  assert.equal(card.english.reminderText, null);
});

test("Echte SourceExpressions bleiben unverändert und sichtbar unaufgelöst; es gibt keine Berechnung oder Coercion", (t) => {
  const f = fixture(t);
  const body = cardSource("Expression Wall")
    .replace(
      'rulesText:"End the run.\\nPay 2 credits."',
      'rulesText: importedText + " / suffix"',
    )
    .replace("rezCost:4", "rezCost:computeCost()");
  f.add("Expression Wall", "corp", "ice", { body });
  const card = loadCardReferences(f.bundle).cards[0]!;
  assert.deepEqual(card.english.rulesText, {
    kind: "source_expression",
    source: 'importedText + " / suffix"',
  });
  assert.equal(card.characteristics.literal, false);
  assert.match(card.characteristics.source, /computeCost\(\)/);
  assert.deepEqual(card.unresolvedFields, [
    "text.rulesText",
    "engine.characteristics",
  ]);
  const selected = selectCardReferences(loadCardReferences(f.bundle), {
    targetSlots: [{ id: "s1", side: "corp", cardType: "ice" }],
    textSources: [],
  });
  assert.equal(selected.coverage.unresolvedSources.length, 1);
});

test("Doppelte und über Spread verdeckte Quellenidentitäten werden nicht nach Reihenfolge geraten", (t) => {
  const f = fixture(t);
  const duplicate = cardSource("Ambiguous Wall").replace(
    'title:"Ambiguous Wall"',
    'title:"Ambiguous Wall",title:"Other"',
  );
  f.add("Ambiguous Wall", "corp", "ice", { body: duplicate });
  assert.throws(() => loadCardReferences(f.bundle), {
    code: "REFERENCE_CARDS_AMBIGUOUS_OBJECT",
  });
  const g = fixture(t);
  g.add("Spread Wall", "corp", "ice", {
    body: cardSource("Spread Wall").replace(
      "text:{",
      "...unknownOverrides,text:{",
    ),
  });
  assert.throws(() => loadCardReferences(g.bundle), {
    code: "REFERENCE_CARDS_AMBIGUOUS_OBJECT",
  });
});

test("Syntaxfehler und Pfadausbruch scheitern strukturiert ohne Quellausschnitte aus Parserfehlern", (t) => {
  const f = fixture(t);
  f.add("Malformed Wall", "corp", "ice", {
    body: 'export const cardSpec = { private_marker: "sensitive',
  });
  assert.throws(
    () => loadCardReferences(f.bundle),
    (error: unknown) =>
      error instanceof Error &&
      !error.message.includes("sensitive") &&
      (error as { code?: string }).code === "REFERENCE_CARDS_PARSE_ERROR",
  );
  const g = fixture(t);
  g.add("Normal Wall");
  g.bundle.titles[0]!.sourcePath =
    "packages/cards/src/specs/../../escape.card-spec.ts";
  assert.throws(() => loadCardReferences(g.bundle), {
    code: "REFERENCE_CARDS_PATH_INVALID",
  });
});

test("Typselektion liefert sämtliche gedruckten Karten jedes Zieltyps plus vollständig benannte Fremdtypen", (t) => {
  const value = corpus(t);
  const selected = selectCardReferences(value, {
    targetSlots: [
      { id: "c1", side: "corp", cardType: "ice" },
      { id: "c2", side: "corp", cardType: "ice" },
    ],
    textSources: [
      { label: "deckIdea", text: "Use Money Agenda in this deck." },
    ],
  });
  const expectedType = value.cards.filter((card) =>
    card.side === "corp" && card.cardType === "ice");
  const expectedNamed = value.cards.find((card) => card.title === "Money Agenda")!;
  const expected = [...expectedType, expectedNamed];
  assert.deepEqual(selected.index.rows.map(([id]) => id).sort(),
    value.cards.map((card) => card.refId).sort());
  assert.deepEqual(selected.cards.map((card) => card.refId).sort(),
    expected.map((card) => card.refId).sort());
  for (const card of selected.cards) {
    assert.deepEqual(card, expected.find((entry) => entry.refId === card.refId));
  }
  assert.deepEqual(selected.coverage.types, [
    { side: "corp", cardType: "ice", total: expectedType.length, selected: expectedType.length, complete: true },
  ]);
  assert.deepEqual(selected.criteria.literalTitleMatches, [
    { title: "Money Agenda", labels: ["deckIdea"] },
  ]);
  assert.equal(
    selected.cards.some((card) => card.title === "Shield"),
    false,
  );
  const withoutReference = selectCardReferences(value, {
    targetSlots: [{ id: "c1", side: "corp", cardType: "ice" }],
    textSources: [{ label: "deckIdea", text: "Use a different card in this deck." }],
  });
  assert.deepEqual(withoutReference.cards.map((card) => card.refId).sort(),
    expectedType.map((card) => card.refId).sort());
  assert.ok(!withoutReference.cards.some((card) => card.refId === expectedNamed.refId));
  assert.ok(
    selected.cards.every(
      (card) => card.english.rulesText && card.characteristics.source,
    ),
  );
  assert.equal(
    selected.coverage.indexBytes,
    Buffer.byteLength(JSON.stringify(selected.index)),
  );
  assert.equal(
    selected.coverage.factsBytes,
    Buffer.byteLength(JSON.stringify(selected.cards)),
  );
});

test("Globale Rollen erhalten den ganzen Index und nur ausdrücklich benannte Fakten ohne Kartentypersatz", (t) => {
  const value = corpus(t);
  const selected = selectCardReferences(value, {
    targetSlots: [],
    textSources: [
      { label: "objective", text: "Contrast Data Wall 2.0 with Shield." },
    ],
  });
  assert.deepEqual(selected.cards.map((card) => card.title).sort(), [
    "Data Wall 2.0",
    "Shield",
  ]);
  assert.deepEqual(selected.coverage.types, []);
  assert.equal(selected.index.rows.length, 5);
  const none = selectCardReferences(value, {
    targetSlots: [],
    textSources: [],
  });
  assert.equal(none.cards.length, 0);
  assert.equal(none.index.rows.length, 5);
});

test("Titelwortgrenzen und längster Titel vermeiden Teilnamen; explizite Titel bleiben unabhängig wählbar", (t) => {
  const value = corpus(t);
  const selected = selectCardReferences(value, {
    targetSlots: [],
    textSources: [
      {
        label: "objective",
        text: "Data Wall 2.0, not a Firewall, and MONEY AGENDA.",
      },
      { label: "notes", text: "Data Wall is separately discussed." },
    ],
    namedTitles: ["shield"],
  });
  assert.deepEqual(selected.cards.map((card) => card.title).sort(), [
    "Data Wall",
    "Data Wall 2.0",
    "Money Agenda",
    "Shield",
  ]);
  assert.equal(
    selected.cards.some((card) => card.title === "Wall"),
    false,
  );
  assert.deepEqual(selected.criteria.explicitTitles, ["Shield"]);
  assert.throws(
    () =>
      selectCardReferences(value, {
        targetSlots: [],
        textSources: [],
        namedTitles: ["Unavailable Old Title"],
      }),
    { code: "REFERENCE_CARDS_UNKNOWN_TITLE" },
  );
});

test("Auswahlgrenzen sind technische Slot-/Quellbindungen, keine stille Kürzung des Faktenkorpus", (t) => {
  const value = corpus(t);
  assert.throws(
    () =>
      selectCardReferences(value, {
        targetSlots: [1, 2, 3, 4].map((id) => ({
          id: String(id),
          side: "corp",
          cardType: "ice",
        })),
        textSources: [],
      }),
    { code: "REFERENCE_CARDS_TARGETS_INVALID" },
  );
  assert.throws(
    () =>
      selectCardReferences(value, {
        targetSlots: [],
        textSources: [
          { label: "objective", text: "Shield" },
          { label: "objective", text: "Wall" },
        ],
      }),
    { code: "REFERENCE_CARDS_TEXT_SOURCES_INVALID" },
  );
});

test("Nur explizites Basisdesign darf bis zu80 eindeutige Ziele binden; alle Typfakten und genannten Titel bleiben vollständig", (t) => {
  const value = corpus(t);
  const slots = Array.from({ length: 80 }, (_, index) => ({
    id: `basic-${index + 1}`,
    side: index % 2 === 0 ? ("corp" as const) : ("runner" as const),
    cardType: index % 2 === 0 ? ("ice" as const) : ("program" as const),
  }));
  const selected = selectCardReferences(value, {
    targetScope: "basic_design",
    targetSlots: slots,
    textSources: [
      {
        label: "directives",
        text: "Keep Money Agenda as an explicit comparison.",
      },
    ],
  });
  assert.equal(selected.criteria.targetScope, "basic_design");
  assert.deepEqual(selected.criteria.targetSlots, slots);
  assert.equal(selected.criteria.targetSlots.length, 80);
  assert.equal(selected.cards.length, value.cards.length);
  assert.ok(
    selected.coverage.types.every(
      (type) => type.complete && type.selected === type.total,
    ),
  );
  for (const targetSlots of [
    [...slots, { ...slots[0]!, id: "basic-81" }],
    [...slots.slice(0, 79), slots[0]!],
  ])
    assert.throws(
      () =>
        selectCardReferences(value, {
          targetScope: "basic_design",
          targetSlots,
          textSources: [],
        }),
      { code: "REFERENCE_CARDS_TARGETS_INVALID" },
    );
  assert.throws(
    () =>
      selectCardReferences(value, {
        targetScope: "focused",
        targetSlots: slots.slice(0, 4),
        textSources: [],
      }),
    { code: "REFERENCE_CARDS_TARGETS_INVALID" },
  );
});

test("Korpus und Auswahl sind unveränderlich, Eingaben bleiben mutierbar und deterministische Auswahl dupliziert keine Karten", (t) => {
  const f = fixture(t);
  f.add("Frozen Wall");
  f.add("Frozen Agenda", "corp", "agenda");
  const before = JSON.stringify(f.bundle);
  const value = loadCardReferences(f.bundle);
  const request = {
    targetSlots: [
      { id: "c1", side: "corp" as const, cardType: "ice" as const },
    ],
    textSources: [
      { label: "objective", text: "Frozen Wall and Frozen Agenda." },
    ],
  };
  const selected = selectCardReferences(value, request);
  assert.equal(JSON.stringify(f.bundle), before);
  assert.equal(Object.isFrozen(f.bundle), false);
  assert.equal(Object.isFrozen(request.targetSlots), false);
  assert.equal(Object.isFrozen(value.cards[0]!.english), true);
  assert.equal(Object.isFrozen(selected.coverage.sources), true);
  assert.throws(() => {
    (selected.cards as unknown as unknown[]).push({});
  }, TypeError);
  assert.throws(() => {
    (selected.cards[0]!.source as { hash: string }).hash = "tampered";
  }, TypeError);
  assert.equal(selected.cards.length, 2);
  assert.deepEqual(selectCardReferences(value, request), selected);
  request.targetSlots[0]!.id = "different";
  assert.equal(selected.criteria.targetSlots[0]!.id, "c1");
});

test("Modelindex ist kompakt, RefIDs binden ausgewählte Facts und bleiben bei neuem Karteninhalt stabil", (t) => {
  const f = fixture(t);
  const source = f.add("Stable Reference Wall");
  f.add("Other Agenda", "corp", "agenda");
  const original = loadCardReferences(f.bundle);
  const before = selectCardReferences(original, {
    targetSlots: [{ id: "c1", side: "corp", cardType: "ice" }],
    textSources: [],
  });
  assert.deepEqual(before.index.columns, [
    "refId",
    "title",
    "side",
    "cardType",
  ]);
  assert.equal(before.index.rows.length, 2);
  assert.equal(
    JSON.stringify(before.index).includes("packages/cards/src/specs"),
    false,
  );
  assert.equal(JSON.stringify(before.index).includes(source.relative), false);
  assert.equal(JSON.stringify(before.index).includes(hash(source.body)), false);
  assert.ok(
    before.coverage.indexBytes <
      Buffer.byteLength(JSON.stringify(original.index)),
  );
  const fact = before.cards[0]!;
  assert.ok(
    before.index.rows.some(
      ([id, title, side, type]) =>
        id === fact.refId &&
        title === fact.title &&
        side === fact.side &&
        type === fact.cardType,
    ),
  );
  assert.equal(fact.source.path, source.relative);
  assert.equal(fact.source.hash, hash(source.body));
  const revised = source.body.replace("rezCost:4", "rezCost:5");
  writeFileSync(source.file, revised);
  f.bundle.manifest.find((entry) => entry.path === source.relative)!.hash =
    hash(revised);
  const updated = loadCardReferences(f.bundle);
  assert.equal(
    updated.cards.find((card) => card.title === fact.title)!.refId,
    fact.refId,
  );
  assert.notEqual(updated.hash, original.hash);
  const after = selectCardReferences(updated, {
    targetSlots: [{ id: "c1", side: "corp", cardType: "ice" }],
    textSources: [],
  });
  assert.deepEqual(after.index, before.index);
  assert.notEqual(after.cards[0]!.source.hash, fact.source.hash);
});

for (const section of ["characteristics", "numeric"] as const)
  for (const value of ["null", "3", "[]"])
    test(`${section}:${value} ist ein falscher Pflichtheader und kein vollständiger Literalbeleg`, (t) => {
      const f = fixture(t);
      const source = cardSource("Invalid Header Wall");
      const body =
        section === "numeric"
          ? source.replace(/numeric:\{[^}]*\}/, `numeric:${value}`)
          : source.replace(
              /characteristics:\{[\s\S]*?\n  \},unique:/,
              `characteristics:${value},unique:`,
            );
      assert.notEqual(body, source);
      f.add("Invalid Header Wall", "corp", "ice", { body });
      assert.throws(() => loadCardReferences(f.bundle), {
        code: "REFERENCE_CARDS_HEADER_INVALID",
      });
    });
