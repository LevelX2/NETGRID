import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { externalCardEvidence } from "../src/art-assets.ts";

const sha = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
function fixture(t: TestContext) {
  const directory = mkdtempSync(path.join(tmpdir(), "netgrid-native-export-"));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  const module =
    "throw new Error('NATIVE_MODULE_MUST_NEVER_EXECUTE'); export const cardSpec={...importedNativeDefinition};";
  const producer = "// Protocol fixture only, not a real execution or game.\n";
  const numeric = {
    installCost: 4,
    memoryCost: null,
    rezCost: null,
    trashCost: null,
    advancementRequirement: null,
    agendaPoints: null,
  };
  const content = {
    kind: "card",
    slotId: "mw-r17",
    side: "runner",
    cardType: "resource",
    characteristics: {
      ...numeric,
      playCost: null,
      strength: null,
      subtypes: [],
      unique: false,
    },
    texts: {
      de: {
        title: "Servicepauschale",
        subtitle: null,
        rulesText: "Erhalte 1 Credit.",
      },
      en: {
        title: "Service Retainer",
        subtitle: null,
        rulesText: "Gain 1 credit.",
      },
    },
    designNotes: "Nur Protokollfixture, kein tatsächlicher Spielnachweis.",
  };
  const artifactHash = sha(JSON.stringify(content));
  const record: any = {
    cardId: "card:mw-r17",
    artifactRevisionId: "fixture-revision",
    artifactHash,
    content,
    implementation: {
      cardDefinitionId: 625,
      specPath:
        "packages/cards/src/experimental/native-evidence/fixture.card-spec.ts",
      specSHA256: sha(module),
      scope: "experimental_testset",
    },
    checks: [
      {
        kind: "engine",
        status: "pass",
        count: 1,
        command: "protocol-fixture-only",
      },
    ],
    games: null,
    limitations: [
      "Nur Protokollfixture; keine tatsächlich ausgeführte Implementierung oder Partie.",
    ],
  };
  const spec = {
    schemaVersion: "card-spec-v1",
    identity: {
      cardDefinitionId: 625,
      title: "Service Retainer",
      side: "runner",
      cardType: "resource",
    },
    text: {
      schemaVersion: "canonical-card-text-v1",
      rulesText: "Gain 1 credit.",
      localizations: {
        de: { title: "Servicepauschale", rulesText: "Erhalte 1 Credit." },
      },
    },
    engine: {
      schemaVersion: "card-mechanical-spec-v1",
      characteristics: {
        numeric,
        playCost: null,
        strength: { kind: "not_applicable" },
        subtypes: [],
      },
    },
    rules: {
      schemaVersion: "card-rules-v1",
      references: [
        {
          source: "project_ruling",
          reference: `studio:card:mw-r17:${artifactHash}`,
        },
      ],
    },
    publication: { schemaVersion: "card-publication-v1", status: "active" },
    printings: [
      {
        schemaVersion: "printing-spec-v1",
        printingId: "fixture",
        setId: "testset",
      },
    ],
  };
  const view = {
    schemaVersion: "public-card-view-v1",
    cardDefinitionId: 625,
    title: "Service Retainer",
    side: "runner",
    cardType: "resource",
    numeric,
    playCost: null,
    strength: { kind: "not_applicable" },
    subtypes: [],
    rulesText: "Gain 1 credit.",
    localizations: {
      de: { title: "Servicepauschale", rulesText: "Erhalte 1 Credit." },
      en: { title: "Service Retainer", rulesText: "Gain 1 credit." },
    },
    printings: [{ printingId: "fixture", setId: "testset" }],
  };
  const manifest: any = {
    schemaVersion: "netgrid.set-design-playtest-source.v1",
    commit: "1".repeat(40),
    files: [
      {
        path: record.implementation.specPath,
        sha256: sha(module),
        bytes: Buffer.byteLength(module),
      },
      { path: "fixtures/empty.ts", sha256: sha(""), bytes: 0 },
    ],
    archive: { file: "source.tar.gz", sha256: "a".repeat(64), bytes: 123 },
  };
  const snapshot: any = {
    schemaVersion: "netgrid.native-card-binding.v1",
    record: structuredClone(record),
    sourceManifest: { file: "manifest.json", sha256: "" },
    sourceModule: { file: "fixture.card-spec.ts", sha256: sha(module) },
    producer: { file: "producer.test.ts", sha256: sha(producer) },
    resolvedSpec: spec,
    publicCardView: view,
    cardRulesFingerprint: "fnv1a64x2:card-rules-v1:" + "1".repeat(16),
    mechanicsSHA256: sha(JSON.stringify(spec.engine)),
  };
  const peer: any = {
    schemaVersion: "netgrid.native-card-binding-peer.v1",
    verdict: "accepted",
    authorId: "fixture-author",
    reviewerId: "fixture-independent-reviewer",
    snapshotSHA256: "",
    sourceManifestSHA256: "",
    sourceArchiveSHA256: manifest.archive.sha256,
    sourceCommit: manifest.commit,
    cardRulesFingerprint: snapshot.cardRulesFingerprint,
    mechanicsSHA256: snapshot.mechanicsSHA256,
  };
  const file = path.join(directory, "evidence.json");
  function seal(updatePeer = true) {
    const manifestBytes = JSON.stringify(manifest);
    snapshot.sourceManifest.sha256 = sha(manifestBytes);
    const snapshotBytes = JSON.stringify(snapshot);
    if (updatePeer) {
      peer.snapshotSHA256 = sha(snapshotBytes);
      peer.sourceManifestSHA256 = sha(manifestBytes);
    }
    const peerBytes = JSON.stringify(peer);
    record.implementation.nativeBinding = {
      snapshotFile: "snapshot.json",
      snapshotSHA256: sha(snapshotBytes),
      peerFile: "peer.json",
      peerSHA256: sha(peerBytes),
    };
    writeFileSync(path.join(directory, "manifest.json"), manifestBytes);
    writeFileSync(path.join(directory, "snapshot.json"), snapshotBytes);
    writeFileSync(path.join(directory, "peer.json"), peerBytes);
    writeFileSync(path.join(directory, "fixture.card-spec.ts"), module);
    writeFileSync(path.join(directory, "producer.test.ts"), producer);
    writeFileSync(
      file,
      JSON.stringify({
        schemaVersion: "netgrid.set-design-external-evidence.v2",
        records: [record],
      }),
    );
  }
  seal();
  const revision = {
    id: record.artifactRevisionId,
    artifactId: record.cardId,
    hash: record.artifactHash,
    content: structuredClone(content),
  };
  const read = () =>
    externalCardEvidence(file, directory, () => revision as any);
  return { directory, file, record, snapshot, manifest, peer, seal, read };
}

test("Hash- und peergebundener Native-Export bleibt ohne importierte CardSpec oder erfundene Spiele sichtbar", (t) => {
  const f = fixture(t);
  const before = readFileSync(f.file);
  const result = f.read();
  assert.equal(result.records[0]!.games, null);
  assert.deepEqual(result.records[0]!.checks, f.record.checks);
  assert.deepEqual(readFileSync(f.file), before);
});

const invalidSnapshotCases: [
  string,
  (f: ReturnType<typeof fixture>) => void,
][] = [
  [
    "DE-Drift",
    (f) => {
      f.snapshot.publicCardView.localizations.de.rulesText =
        "Erhalte 9 Credits.";
    },
  ],
  [
    "kanonischer EN-Drift",
    (f) => {
      f.snapshot.publicCardView.localizations.en.rulesText = "Gain 9 credits.";
    },
  ],
  [
    "Untertitel-Drift",
    (f) => {
      f.snapshot.publicCardView.localizations.en.subtitle = "Unbound subtitle";
    },
  ],
  [
    "Definition-ID-Drift",
    (f) => {
      f.snapshot.publicCardView.cardDefinitionId = 999;
    },
  ],
  [
    "Header-Drift",
    (f) => {
      f.snapshot.publicCardView.numeric = {
        ...f.snapshot.publicCardView.numeric,
        installCost: 5,
      };
    },
  ],
  [
    "Scope-Drift",
    (f) => {
      f.record.implementation.scope = "normal_pool";
    },
  ],
  [
    "anderer Quellenpfad",
    (f) => {
      f.record.implementation.specPath = "../private.ts";
    },
  ],
  [
    "fehlende Manifestquelle",
    (f) => {
      f.manifest.files.shift();
    },
  ],
  [
    "doppelte Manifestquelle",
    (f) => {
      f.manifest.files.push(structuredClone(f.manifest.files[0]));
    },
  ],
  [
    "Manipulierter Manifestquellhash",
    (f) => {
      f.manifest.files[0].sha256 = "0".repeat(64);
    },
  ],
  [
    "Manifest-Pfadtraversal",
    (f) => {
      f.manifest.files[1].path = "../private.ts";
    },
  ],
  [
    "inaktive Testprojektion",
    (f) => {
      f.snapshot.resolvedSpec.publication.status = "experimental";
    },
  ],
  [
    "echter Produktpool statt Testset",
    (f) => {
      f.snapshot.resolvedSpec.printings[0].setId = "originalset-v1";
    },
  ],
  [
    "fremde Studioprovenienz",
    (f) => {
      f.snapshot.resolvedSpec.rules.references[0].reference =
        "studio:unrelated";
    },
  ],
  [
    "selbst angenommener Export",
    (f) => {
      f.peer.reviewerId = f.peer.authorId;
    },
  ],
  [
    "Abnahme-ID mit Rand-Leerzeichen",
    (f) => {
      f.peer.reviewerId = f.peer.authorId + " ";
    },
  ],
  [
    "zurückgegebener Export",
    (f) => {
      f.peer.verdict = "changes_requested";
    },
  ],
  [
    "fremdes Quellenarchiv",
    (f) => {
      f.peer.sourceArchiveSHA256 = "f".repeat(64);
    },
  ],
  [
    "fremder Sourcecommit",
    (f) => {
      f.peer.sourceCommit = "9".repeat(40);
    },
  ],
  [
    "fremder mechanischer Fingerprint",
    (f) => {
      f.peer.cardRulesFingerprint = "fnv1a64x2:card-rules-v1:" + "7".repeat(16);
    },
  ],
  [
    "abweichende Mechanikbytes",
    (f) => {
      f.snapshot.resolvedSpec.engine.extraField = "changed after export";
    },
  ],
  [
    "nachträglich erhöhter Testzähler",
    (f) => {
      f.record.checks[0].count = 9000;
    },
  ],
  [
    "nachträglich behauptete Partien",
    (f) => {
      f.record.games = {
        status: "completed",
        controlGames: 2,
        candidateGames: 2,
        regularResults: 4,
        replayPassed: 4,
        illegalActions: 0,
        sourceHash: "a".repeat(64),
        pairingIds: ["1", "2"],
        reportDirectory: "docs/Berichte/fixture",
      };
    },
  ],
];
for (const [name, change] of invalidSnapshotCases)
  test(`${name} scheitert auch mit neu gehashtem Export sichtbar`, (t) => {
    const f = fixture(t);
    change(f);
    f.seal();
    assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  });

test("Neuer Export erhält keine alte Abnahme", (t) => {
  const f = fixture(t);
  const old = f.read().records[0]!;
  const oldPeerBinding = f.peer.snapshotSHA256;
  f.snapshot.record.limitations.push("Neue nicht geprüfte Einschränkung");
  f.record.limitations.push("Neue nicht geprüfte Einschränkung");
  f.seal(false);
  assert.equal(f.peer.snapshotSHA256, oldPeerBinding);
  assert.notEqual(f.record.implementation.nativeBinding.snapshotSHA256, oldPeerBinding);
  assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  // Synthetic independent peer accepts the exact changed export, not the old one.
  f.seal(true);
  assert.notEqual(f.peer.snapshotSHA256, oldPeerBinding);
  assert.equal(f.peer.snapshotSHA256, f.record.implementation.nativeBinding.snapshotSHA256);
  const reviewed = f.read().records[0]!;
  assert.deepEqual(reviewed.limitations, [...old.limitations, "Neue nicht geprüfte Einschränkung"]);
  assert.deepEqual(reviewed.checks, old.checks);
  assert.equal(reviewed.games, null);
});
test("Geänderte physische Quelle oder Producerdatei scheitert trotz unverändertem Export", (t) => {
  const f = fixture(t);
  writeFileSync(path.join(f.directory, "fixture.card-spec.ts"), "changed");
  assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
  f.seal();
  writeFileSync(path.join(f.directory, "producer.test.ts"), "changed");
  assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
});
test("Native Dateipfade verlassen das gebundene Nachweisverzeichnis nicht", (t) => {
  const f = fixture(t);
  f.snapshot.sourceModule.file = "../private.ts";
  f.seal();
  assert.throws(f.read, { code: "CARD_EVIDENCE_INVALID" });
});
