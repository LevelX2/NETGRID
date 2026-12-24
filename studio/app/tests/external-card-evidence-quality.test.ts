import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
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
  externalCardEvidence,
  type ExternalCardEvidence,
  type ExternalCardEvidenceRecord,
} from "../src/art-assets.ts";
import type { ArtifactRevision } from "../src/set-project.ts";
import { readPrintedCardSpecBinding } from "../src/reference-cards.ts";

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const games = {
  status: "completed" as const,
  controlGames: 2,
  candidateGames: 2,
  regularResults: 4,
  replayPassed: 4,
  illegalActions: 0,
  sourceHash: "2".repeat(64),
  pairingIds: ["949", "950"],
  reportDirectory: "docs/Berichte/isolated-fixture",
};
function fixture(t: TestContext) {
  const repository = mkdtempSync(
    path.join(tmpdir(), "netgrid-native-card-evidence-"),
  );
  t.after(() => {
    assert.equal(
      path.dirname(path.resolve(repository)),
      path.resolve(tmpdir()),
    );
    rmSync(repository, { recursive: true });
  });
  const content: ExternalCardEvidenceRecord["content"] = {
    kind: "card",
    slotId: "mw-r17",
    side: "runner",
    cardType: "resource",
    characteristics: {
      installCost: 4,
      rezCost: null,
      playCost: null,
      trashCost: null,
      memoryCost: null,
      advancementRequirement: null,
      agendaPoints: null,
      strength: null,
      subtypes: [],
      unique: true,
    },
    texts: {
      de: {
        title: "Servicepauschale",
        subtitle: null,
        rulesText: "Erhalte zu Beginn jedes deiner Züge 1 Credit.",
      },
      en: {
        title: "Service Retainer",
        subtitle: null,
        rulesText: "Gain 1 credit at the start of each of your turns.",
      },
    },
    designNotes:
      "Isolierte Nachweisfixture, keine tatsächlich gespielten Partien.",
  };
  const artifactHash = hash(JSON.stringify(content));
  const record: ExternalCardEvidenceRecord = {
    cardId: "card:mw-r17",
    artifactRevisionId: randomUUID(),
    artifactHash,
    content,
    implementation: {
      cardDefinitionId: 625,
      specPath: "packages/cards/src/specs/testset/native_fixture.card-spec.ts",
      specSHA256: "",
      scope: "experimental_testset",
    },
    checks: [
      {
        kind: "engine",
        status: "pass",
        count: 3,
        command: "isolated-fixture-check",
      },
    ],
    games: null,
    limitations: [
      "Nur eine isolierte Protokollfixture; kein Balance- oder Nutzungsnachweis.",
    ],
  };
  const revision = {
    id: record.artifactRevisionId,
    artifactId: record.cardId,
    hash: record.artifactHash,
    content: structuredClone(content),
  } as ArtifactRevision;
  const envelope: ExternalCardEvidence = {
    schemaVersion: "netgrid.set-design-external-evidence.v2",
    records: [record],
  };
  const file = path.join(repository, "evidence.json");
  const source = path.join(repository, record.implementation.specPath);
  mkdirSync(path.dirname(source), { recursive: true });
  const body = `
import { cardDefinitionId, type CardSpec } from "../..";
throw new Error("THIS SPEC MUST NOT EXECUTE");
export const cardSpec = {
 schemaVersion: "card-spec-v1",
 identity: {cardDefinitionId:cardDefinitionId(625),title:"Service Retainer",side:"runner",cardType:"resource"},
 text:{schemaVersion:"canonical-card-text-v1",rulesText:${JSON.stringify(content.texts.en.rulesText)},localizations:{de:{title:"Servicepauschale",rulesText:${JSON.stringify(content.texts.de.rulesText)}}}},
 rules:{schemaVersion:"card-rules-v1",references:[{source:"project_ruling",reference:${JSON.stringify(`studio:${record.cardId}:${artifactHash}`)}}]},
 engine:{schemaVersion:"card-mechanical-spec-v1",characteristics:{faction:"neutral_demo",subtypes:[],numeric:{installCost:4,memoryCost:null,rezCost:null,trashCost:null,advancementRequirement:null,agendaPoints:null},playCost:null,strength:{kind:"not_applicable"}},unique:{kind:"unique_by_title",controller:"runner"}},
 printings:[{schemaVersion:"printing-spec-v1",printingId:"fixture",setId:"testset"}],
 publication:{schemaVersion:"card-publication-v1",status:"active"}
} satisfies CardSpec;`;
  const writeEnvelope = () => writeFileSync(file, JSON.stringify(envelope));
  function writeSource(value: string) {
    writeFileSync(source, value);
    record.implementation.specSHA256 = hash(value);
    writeEnvelope();
  }
  writeSource(body);
  const read = (lookup = (_id: string) => revision) =>
    externalCardEvidence(file, repository, lookup);
  return {
    repository,
    file,
    source,
    body,
    envelope,
    record,
    revision,
    writeEnvelope,
    writeSource,
    read,
  };
}

test("Engine-only bleibt mit games:null sichtbar, ohne CardSpecausführung oder erfundene Partien", (t) => {
  const f = fixture(t);
  const before = readFileSync(f.file, "utf8");
  const result = f.read();
  assert.deepEqual(result, f.envelope);
  assert.equal(result.records[0]!.games, null);
  assert.deepEqual(
    result.records[0]!.checks.map((c) => c.kind),
    ["engine"],
  );
  assert.equal(readFileSync(f.file, "utf8"), before);
});

test("Engine und KI können gemeinsam belegt sein, während Partien ausdrücklich fehlen", (t) => {
  const f = fixture(t);
  f.record.checks.push({
    kind: "ai",
    status: "pass",
    count: 1,
    command: "isolated-ai-fixture",
  });
  f.writeEnvelope();
  const result = f.read().records[0]!;
  assert.equal(result.games, null);
  assert.deepEqual(
    result.checks.map((c) => [c.kind, c.count]),
    [
      ["engine", 3],
      ["ai", 1],
    ],
  );
});

test("Echte abgeschlossene Spielstruktur behält alle Paarungs-, Quellen- und Replayfelder unverändert", (t) => {
  const f = fixture(t);
  f.record.games = structuredClone(games);
  f.writeEnvelope();
  assert.deepEqual(f.read().records[0]!.games, games);
});

test("Fehlende Stufe, alter Vertrag und Nullspiel-Completion sind keine Ersatznachweise", (t) => {
  const f = fixture(t);
  const original = structuredClone(f.envelope);
  for (const mutation of [
    (x: any) => {
      x.schemaVersion = "netgrid.set-design-external-evidence.v1";
    },
    (x: any) => {
      delete x.records[0].games;
    },
    (x: any) => {
      x.records[0].games = {};
    },
    (x: any) => {
      x.records[0].games = {
        ...games,
        controlGames: 0,
        candidateGames: 0,
        regularResults: 0,
        replayPassed: 0,
      };
    },
    (x: any) => {
      x.records[0].games = { ...games, pairingIds: [] };
    },
    (x: any) => {
      x.records[0].games = { ...games, regularResults: 5 };
    },
    (x: any) => {
      x.records[0].games = { ...games, pairingIds: ["949", "949"] };
    },
  ]) {
    const value = structuredClone(original);
    mutation(value);
    writeFileSync(f.file, JSON.stringify(value));
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  }
});

test("SHA-Drift und nicht gespeicherte Artifactfassung scheitern sichtbar", (t) => {
  const f = fixture(t);
  writeFileSync(f.source, f.body + "\n// newer bytes");
  assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  f.writeSource(f.body);
  const changed = structuredClone(f.revision);
  if (changed.content.kind === "card")
    changed.content.texts.de.rulesText = "Andere Fassung.";
  assert.throws(() => f.read(() => changed), { code: "CARD_EVIDENCE_INVALID" });
});

test("Auch neu gehashte Specbytes müssen dieselbe Definition, Seite und denselben Typ tragen", (t) => {
  const f = fixture(t);
  for (const [before, after] of [
    ["cardDefinitionId(625)", "cardDefinitionId(626)"],
    ['side:"runner"', 'side:"corp"'],
    ['cardType:"resource"', 'cardType:"hardware"'],
  ]) {
    f.writeSource(f.body.replace(before!, after!));
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  }
});

test("Gedruckter Header sowie DE und kanonisches EN müssen exakt der gespeicherten Fassung entsprechen", (t) => {
  const f = fixture(t);
  for (const [before, after] of [
    ["installCost:4", "installCost:5"],
    ['strength:{kind:"not_applicable"}', 'strength:{kind:"fixed",value:1}'],
    ["subtypes:[]", 'subtypes:["connection"]'],
    [
      'unique:{kind:"unique_by_title",controller:"runner"}',
      'unique:{kind:"unique_by_title",controller:"corp"}',
    ],
    ['title:"Service Retainer"', 'title:"Different Retainer"'],
    ['title:"Servicepauschale"', 'title:"Andere Pauschale"'],
    [
      JSON.stringify(f.record.content.texts.de.rulesText),
      '"Erhalte 2 Credits."',
    ],
    [JSON.stringify(f.record.content.texts.en.rulesText), '"Gain 2 credits."'],
    [
      'schemaVersion:"canonical-card-text-v1",',
      'schemaVersion:"canonical-card-text-v1",subtitle:"Unbound English subtitle",',
    ],
    [
      'de:{title:"Servicepauschale",',
      'de:{subtitle:"Ungebundener Untertitel",title:"Servicepauschale",',
    ],
  ]) {
    f.writeSource(f.body.replace(before!, after!));
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  }
});

test("Feste gedruckte Kosten, Stärke und Untertypen werden ohne Engineimport exakt projiziert", (t) => {
  const f = fixture(t);
  const body = f.body
    .replace("playCost:null", 'playCost:{kind:"fixed",credits:2}')
    .replace(
      'strength:{kind:"not_applicable"}',
      'strength:{kind:"fixed",value:3}',
    )
    .replace("subtypes:[]", 'subtypes:["wall"]');
  const projected = readPrintedCardSpecBinding(
    body,
    f.record.implementation.specPath,
  );
  assert.equal(projected.characteristics.playCost, 2);
  assert.deepEqual(projected.characteristics.strength, {
    kind: "fixed",
    value: 3,
  });
  assert.deepEqual(projected.characteristics.subtypes, ["wall"]);
  assert.ok(Object.isFrozen(projected));
  assert.ok(Object.isFrozen(projected.characteristics));
});

test("Genuin leere DE/EN-Regeltexte bleiben leer; fehlender Untertitel ist ausdrückliches null", (t) => {
  const f = fixture(t);
  const body = f.body
    .replace(JSON.stringify(f.record.content.texts.de.rulesText), '""')
    .replace(JSON.stringify(f.record.content.texts.en.rulesText), '""');
  const projected = readPrintedCardSpecBinding(
    body,
    f.record.implementation.specPath,
  );
  assert.equal(projected.texts.de.rulesText, "");
  assert.equal(projected.texts.en.rulesText, "");
  assert.equal(projected.texts.de.subtitle, null);
  assert.equal(projected.texts.en.subtitle, null);
});

test("Gedruckter Stimmungstext bleibt zweisprachig und vom Regeltext getrennt", (t) => {
  const f = fixture(t);
  const en = "“The bite didn’t hurt. The bill did.”";
  const de = "„Der Biss tat nicht weh. Die Rechnung schon.“";
  const body = f.body
    .replace(
      'schemaVersion:"canonical-card-text-v1",',
      `schemaVersion:"canonical-card-text-v1",flavorText:${JSON.stringify(en)},`,
    )
    .replace(
      'title:"Servicepauschale",',
      `title:"Servicepauschale",flavorText:${JSON.stringify(de)},`,
    );
  const projected = readPrintedCardSpecBinding(body, f.record.implementation.specPath);
  assert.equal(projected.texts.en.flavorText, en);
  assert.equal(projected.texts.de.flavorText, de);
  assert.equal(projected.texts.en.rulesText, f.record.content.texts.en.rulesText);
  assert.equal(projected.texts.de.rulesText, f.record.content.texts.de.rulesText);
  assert.throws(
    () => readPrintedCardSpecBinding(
      body.replace(`flavorText:${JSON.stringify(de)},`, ""),
      f.record.implementation.specPath,
    ),
    { code: "REFERENCE_CARDS_BINDING_TEXT_INVALID" },
  );
  assert.throws(
    () => readPrintedCardSpecBinding(
      body.replace(`flavorText:${JSON.stringify(en)}`, "flavorText:unknownText"),
      f.record.implementation.specPath,
    ),
    { code: "REFERENCE_CARDS_LITERAL_REQUIRED" },
  );
});

test("Anderer ansonsten gültiger Slot darf nicht an dieselbe Spec gehängt werden", (t) => {
  const f = fixture(t);
  assert.deepEqual(f.read(), f.envelope);
  const oldReference = `studio:${f.record.cardId}:${f.record.artifactHash}`;
  f.record.cardId = "card:mw-r18";
  f.record.content.slotId = "mw-r18";
  f.record.artifactHash = hash(JSON.stringify(f.record.content));
  f.record.artifactRevisionId = randomUUID();
  f.writeEnvelope();
  const independentRevision = {
    ...f.revision,
    id: f.record.artifactRevisionId,
    artifactId: f.record.cardId,
    hash: f.record.artifactHash,
    content: structuredClone(f.record.content),
  };
  const lookup = (id: string) => {
    assert.equal(id, independentRevision.id);
    return independentRevision;
  };
  assert.throws(() => f.read(lookup), {
    code: "CARD_EVIDENCE_INVALID",
  });
  f.writeSource(f.body.replace(oldReference,
    `studio:${f.record.cardId}:${f.record.artifactHash}`));
  assert.deepEqual(f.read(lookup), f.envelope);
});

test("Fremde oder fehlende Studio-Provenienz ist auch bei passendem Text und Header kein Nachweis", (t) => {
  const f = fixture(t);
  for (const replacement of [
    "studio:card:mw-r17:" + "0".repeat(64),
    "studio:card:mw-c04:" + f.record.artifactHash,
    "unrelated-project-rule",
  ]) {
    f.writeSource(
      f.body.replace(
        `studio:${f.record.cardId}:${f.record.artifactHash}`,
        replacement,
      ),
    );
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  }
});

test("Unbelegte Ausdrücke, variable Header und falscher Setbereich erhalten keine AST-Freigabe", (t) => {
  const f = fixture(t);
  for (const [before, after] of [
    ["installCost:4", "installCost:calculateCost()"],
    ['title:"Service Retainer"', "title:computeTitle()"],
    [
      'strength:{kind:"not_applicable"}',
      'strength:{kind:"variable",minimum:1}',
    ],
    ["playCost:null", 'playCost:{kind:"variable",minimum:0}'],
    ['setId:"testset"', 'setId:"originalset-v1"'],
  ]) {
    f.writeSource(f.body.replace(before!, after!));
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  }
});

for (const [name, declaration] of [
  ["missing", ""],
  [
    "disabled",
    'publication:{schemaVersion:"card-publication-v1",status:"disabled",blockReason:"Verworfener Entwurf"}',
  ],
  [
    "experimental",
    'publication:{schemaVersion:"card-publication-v1",status:"experimental"}',
  ],
  [
    "unknown_schema",
    'publication:{schemaVersion:"card-publication-v2",status:"active"}',
  ],
  ["unresolved", "publication:resolvePublication()"],
  [
    "invalid_active_fields",
    'publication:{schemaVersion:"card-publication-v1",status:"active",blockReason:"Widersprüchlich"}',
  ],
] as const)
  test(`Publication ${name} darf trotz passendem SHA und Druckfeldern keine aktive Testsetumsetzung bezeugen`, (t) => {
    const f = fixture(t);
    f.writeSource(
      f.body.replace(
        'publication:{schemaVersion:"card-publication-v1",status:"active"}',
        declaration,
      ),
    );
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  });
