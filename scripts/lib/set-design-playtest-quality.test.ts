import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { simulateAiGame } from "../../packages/ai/src/product-simulation.ts";
import { assertValidAiDeckSnapshotForRuntime } from "../../packages/ai/src/deck-strategy-snapshot-validation.ts";
import type { AiDecisionInputWithDeckCapabilities } from "../../packages/ai/src/runtime/ai-decision-input.ts";
import type { DeckDefinition } from "../../packages/shared/src/index.ts";
import type { AiSimulationAppliedActionCapture } from "../../packages/ai/src/simulation/ai-simulation-config.ts";
import {
  auditCapture,
  createCaptureWriter,
  validateCapturedAction,
  type CaptureBinding,
  type CapturedAction,
  type CaptureDecks,
} from "./set-design-playtest-capture.ts";
import {
  parsePlaytestAssignment,
  readBoundFile,
  sha256,
  validateAssignmentDecks,
} from "./set-design-playtest-contract.ts";
import {
  captureSourceSnapshot,
  verifySourceArchive,
  verifySourceManifest,
} from "./set-design-playtest-source.ts";
import {
  registryCommand,
  recordPlaytestPerformance,
  sameRegistryEvidence,
  savePlaytestEvidence,
} from "../run-set-design-playtest.ts";

const root = resolve(import.meta.dirname, "../..");
const temporary = mkdtempSync(join(tmpdir(), "netgrid-set-playtest-quality-"));
after(() => rmSync(temporary, { recursive: true }));
function write(path: string, value: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, value);
}
const profile = "data/decks/deck-format-profiles-1.3.0.json";
const spec =
  "packages/cards/src/specs/maintenance-window/mw_c02_liquidity-release.card-spec.ts";
const fixture = join(temporary, "fixture");
mkdirSync(fixture);
for (const path of [profile, spec])
  write(join(fixture, path), readFileSync(join(root, path)));
const artifactSource = "source/artifact.json",
  artifactHash =
    "21546f2d3092224a697359e60b4451a03904c07f582c9b8218d52dc055c54103",
  revisionId = "test-revision";
const artifactContent = {
  kind: "card",
  slotId: "mw-c02",
  side: "corp",
  cardType: "agenda",
  characteristics: {
    installCost: null,
    rezCost: null,
    playCost: null,
    trashCost: null,
    memoryCost: null,
    advancementRequirement: 4,
    agendaPoints: 2,
    strength: null,
    subtypes: ["gray_ops"],
    unique: false,
  },
  texts: {
    de: {
      title: "Wir nennen das Effizienz",
      subtitle: null,
      rulesText:
        "Wenn du diese Agenda wertest, erhalte 3 Credits.\n\nDas erste Mal in jedem Zug, wenn du eine deiner Karten überlastest, erhalte 2 Credits.",
    },
    en: {
      title: "We Call It Efficiency",
      subtitle: null,
      rulesText:
        "When you score this agenda, gain 3 credits.\n\nThe first time each turn you overload one of your cards, gain 2 credits.",
    },
  },
  designNotes:
    "Independent literal printed-card fixture; no Engine rule proof.",
};
const otherArtifactHash =
  "abca809ed20ff7263c67a5e5fcb66c24415fb31100a5e4cc2ce4a38184147f43";
const otherArtifactContent = {
  ...structuredClone(artifactContent),
  slotId: "mw-c04",
  characteristics: {
    ...artifactContent.characteristics,
    advancementRequirement: 5,
  },
  texts: {
    de: {
      title: "Wiederaufbauplan",
      subtitle: null,
      rulesText:
        "Wenn du Wiederaufbauplan wertest, lege 3 Wiederaufbaumarker auf diese Agenda.\n\nEine Aktion, entferne 1 Wiederaufbaumarker von dieser Agenda: Installiere eine offenliegende Node oder ein offenliegendes Upgrade aus deinen Archives. Bezahle die normalen Installationskosten. Danach darfst du diese Karte rezzen und bezahlst dafür die normalen Rezkosten. Verwende diese Fähigkeit nur in deinem eigenen Hauptzug.",
    },
    en: {
      title: "Restoration Blueprint",
      subtitle: null,
      rulesText:
        "When you score Restoration Blueprint, put 3 rebuild counters on this agenda.\n\nAction, remove 1 rebuild counter from this agenda: Install a face-up node or upgrade from your Archives. Pay its normal installation costs. Then you may rez that card, paying its normal rez costs. Use this ability only during your own action phase.",
    },
  },
};
write(
  join(fixture, artifactSource),
  JSON.stringify({
    revisions: [
      {
        artifactId: "card:mw-c02",
        id: revisionId,
        hash: artifactHash,
        content: artifactContent,
      },
      {
        artifactId: "card:mw-c04",
        id: "test-revision-c04",
        hash: otherArtifactHash,
        content: otherArtifactContent,
      },
    ],
  }),
);
const ref = (path: string) => ({
  path,
  sha256: sha256(readFileSync(join(fixture, path))),
});
const catalog = JSON.parse(
  readFileSync(
    join(root, "data/decks/standard-deck-catalog-1.0.0.json"),
    "utf8",
  ),
);
function deck(id: string): DeckDefinition {
  const deck = catalog.decks.find((value: any) => value.standardDeckId === id);
  assert.ok(deck);
  return {
    id,
    name: deck.name,
    side: deck.side,
    identity: deck.identityCardId,
    cards: deck.cards.map((value: any) => ({
      id: value.cardId,
      quantity: value.quantity,
    })),
  };
}
const RUNNER_ID = "standard_runner_rd_express_v2";
const CONTROL_CORP_ID = "standard_corp_code_rot_bitte_eintreten_2026_07_16";
function assignment() {
  const runner = deck(RUNNER_ID);
  const control = deck("standard_corp_code_rot_bitte_eintreten_2026_07_16");
  const candidate = structuredClone(control);
  candidate.id = "candidate";
  candidate.cards = candidate.cards.map((card: any) =>
    card.id === 63 ? { ...card, id: 638 } : card,
  );
  return {
    schemaVersion: "netgrid.set-design-playtest-assignment.v2",
    jobId: "test-set-playtest",
    question: "Technical test",
    sourceManifest: { path: "source/manifest.json", sha256: "b".repeat(64) },
    format: {
      ...ref(profile),
      profileId: "netgrid_private_local_classic_proteus_playtest_v1",
    },
    cards: [
      {
        artifactId: "card:mw-c02",
        revisionId,
        artifactHash,
        definitionId: 638,
        artifactSource: ref(artifactSource),
        spec: ref(spec),
      },
    ],
    seeds: ["adapter-new-01", "adapter-new-02"],
    excludedDiscoverySeeds: ["mw-c02-discovery-01", "mw-c02-discovery-02"],
    maxActions: 1200,
    ai: {
      mode: "current_candidate",
      difficulty: "hard",
      runnerProfileId: "runner-ai-v0.9-hard",
      corpProfileId: "corp-ai-v0.9-hard",
    },
    decks: [runner, control, candidate],
    variants: [
      {
        key: "control",
        label: "Control",
        kind: "control",
        runnerDeckId: runner.id,
        corpDeckId: control.id,
      },
      {
        key: "candidate",
        label: "Candidate",
        kind: "candidate",
        runnerDeckId: runner.id,
        corpDeckId: candidate.id,
      },
    ],
  };
}

test("strict assignment binds seeds, exact file digests and immutable legal decks", () => {
  const job = parsePlaytestAssignment(assignment());
  const validated = validateAssignmentDecks(fixture, job);
  assert.equal(validated.snapshots.candidate!.validation.ok, true);
  assert.equal(validated.snapshots.candidate!.immutable, true);
  assert.equal(
    validated.decks.candidate!.cards.find((card) => card.id === 638)!.quantity,
    3,
  );
  assert.equal(validated.snapshots[CONTROL_CORP_ID]!.validation.ok, true);
  assert.throws(
    () => parsePlaytestAssignment({ ...assignment(), surprise: true }),
    /ASSIGNMENT_SCHEMA/,
  );
  const reused = assignment();
  reused.seeds[0] = "mw-c02-discovery-01";
  assert.throws(() => parsePlaytestAssignment(reused), /DISCOVERY_SEED_REUSED/);
});

test("existing validator blocks wrong size, unknown experimental card and wrong artifact/spec binding", () => {
  const wrong = assignment();
  wrong.decks
    .find((entry) => entry.id === wrong.variants[1]!.corpDeckId)!
    .cards.pop();
  assert.throws(
    () => validateAssignmentDecks(fixture, parsePlaytestAssignment(wrong)),
    /DECK_INVALID/,
  );
  const unknown = assignment();
  unknown.decks.find(
    (entry) => entry.id === unknown.variants[1]!.corpDeckId,
  )!.cards[0]!.id = 999999;
  assert.throws(
    () => validateAssignmentDecks(fixture, parsePlaytestAssignment(unknown)),
    /EXPERIMENT_SCOPE/,
  );
  const wrongRevision = assignment();
  wrongRevision.cards[0]!.revisionId = "other";
  assert.throws(
    () =>
      validateAssignmentDecks(fixture, parsePlaytestAssignment(wrongRevision)),
    /ARTIFACT_BINDING/,
  );
  const wrongSpec = assignment();
  wrongSpec.cards[0]!.definitionId = 622;
  assert.throws(
    () => validateAssignmentDecks(fixture, parsePlaytestAssignment(wrongSpec)),
    /SPEC_BINDING/,
  );
});

test("format validator, rather than an invented 45-card parser rule, owns size", () => {
  const value = assignment();
  value.decks
    .find((entry) => entry.side === "runner")!
    .cards.push({ id: 29, quantity: 1 });
  // The parser accepts this size; the normal validator remains responsible for legality.
  assert.equal(
    parsePlaytestAssignment(value)
      .decks.find((entry) => entry.side === "runner")!
      .cards.reduce((sum, card) => sum + card.quantity, 0),
    46,
  );
});

test("bound source reads reject drift and path escapes", () => {
  assert.throws(
    () => readBoundFile(fixture, { ...ref(spec), sha256: "0".repeat(64) }),
    /SOURCE_DRIFT/,
  );
  const value = assignment();
  value.cards[0]!.spec.path = "../outside.ts";
  assert.throws(() => parsePlaytestAssignment(value), /UNSAFE_PATH/);
});

test("another declared author revision from the same packet cannot be paired with Spec638", () => {
  const value = assignment();
  value.cards[0] = {
    ...value.cards[0]!,
    artifactId: "card:mw-c04",
    revisionId: "test-revision-c04",
    artifactHash: otherArtifactHash,
  };
  assert.throws(
    () => validateAssignmentDecks(fixture, parsePlaytestAssignment(value)),
    /ARTIFACT_SPEC_TEXT/,
  );
});

test("slot, printed header, both language texts and explicit author provenance bind separately", () => {
  const cases: Array<[string, (revision: any) => void, RegExp]> = [
    [
      "slot",
      (r) => {
        r.content.slotId = "mw-c04";
      },
      /ARTIFACT_SPEC_IDENTITY/,
    ],
    [
      "side",
      (r) => {
        r.content.side = "runner";
      },
      /ARTIFACT_SPEC_IDENTITY/,
    ],
    [
      "type",
      (r) => {
        r.content.cardType = "asset";
      },
      /ARTIFACT_SPEC_IDENTITY/,
    ],
    [
      "cost",
      (r) => {
        r.content.characteristics.rezCost = 1;
      },
      /ARTIFACT_SPEC_HEADER/,
    ],
    [
      "agenda",
      (r) => {
        r.content.characteristics.advancementRequirement = 5;
      },
      /ARTIFACT_SPEC_HEADER/,
    ],
    [
      "missing-header",
      (r) => {
        delete r.content.characteristics.memoryCost;
      },
      /ARTIFACT_SPEC_HEADER/,
    ],
    [
      "unique",
      (r) => {
        r.content.characteristics.unique = true;
      },
      /ARTIFACT_SPEC_HEADER/,
    ],
    [
      "de",
      (r) => {
        r.content.texts.de.rulesText += " Falscher Zusatz.";
      },
      /ARTIFACT_SPEC_TEXT/,
    ],
    [
      "en",
      (r) => {
        r.content.texts.en.title = "Another Card";
      },
      /ARTIFACT_SPEC_TEXT/,
    ],
    [
      "missing-en",
      (r) => {
        delete r.content.texts.en;
      },
      /ARTIFACT_SPEC_TEXT/,
    ],
    [
      "provenance",
      (r) => {
        r.hash = "c".repeat(64);
      },
      /ARTIFACT_SPEC_PROVENANCE/,
    ],
  ];
  for (const [name, change, failure] of cases) {
    const revision = {
      artifactId: "card:mw-c02",
      id: revisionId,
      hash: artifactHash,
      content: structuredClone(artifactContent),
    };
    change(revision);
    const path = `source/${name}.json`;
    write(join(fixture, path), JSON.stringify({ revisions: [revision] }));
    const value = assignment();
    value.cards[0]!.artifactSource = ref(path);
    value.cards[0]!.artifactHash = revision.hash;
    assert.throws(
      () => validateAssignmentDecks(fixture, parsePlaytestAssignment(value)),
      failure,
      name,
    );
  }
});

test("snapshot stores actual dirty/untracked source bytes, verifies archive and catches later drift", async () => {
  const repo = join(temporary, "snapshot-repo");
  mkdirSync(repo);
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: repo, stdio: "pipe" });
  git("init");
  write(join(repo, "source/base.ts"), "export const base = 1;\n");
  git("add", ".");
  git(
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-m",
    "fixture",
  );
  write(join(repo, "source/base.ts"), "export const base = 2;\n");
  write(join(repo, "source/new.ts"), "// untracked\n");
  const ref = await captureSourceSnapshot(
    repo,
    join(repo, "evidence"),
    [],
    ["source"],
  );
  const manifest = verifySourceManifest(repo, ref);
  assert.deepEqual(
    manifest.files.map((file) => file.path),
    ["source/base.ts", "source/new.ts"],
  );
  await verifySourceArchive(
    join(repo, "evidence/source-snapshot.tar.gz"),
    manifest.files,
  );
  const corrupted = structuredClone(manifest.files);
  corrupted[0]!.sha256 = "0".repeat(64);
  await assert.rejects(
    verifySourceArchive(
      join(repo, "evidence/source-snapshot.tar.gz"),
      corrupted,
    ),
    /SNAPSHOT_HASH_MISMATCH/,
  );
  write(join(repo, "source/base.ts"), "changed again");
  assert.throws(() => verifySourceManifest(repo, ref), /SOURCE_DRIFT/);
});

const binding: CaptureBinding = {
  assignmentHash: "a".repeat(64),
  sourceManifestHash: "b".repeat(64),
  pairingId: "test",
  variant: "control",
  seed: "set-playtest-capture-invariance",
  matchId: "playtest-capture-match",
};
let first: AiSimulationAppliedActionCapture | undefined;
let summary: ReturnType<typeof simulateAiGame>;
const trace = join(temporary, "native.trace.jsonl");
const captureValidated = validateAssignmentDecks(
  fixture,
  parsePlaytestAssignment(assignment()),
);
const captureDecks: CaptureDecks = {
  runner: captureValidated.snapshots[RUNNER_ID]!,
  corp: captureValidated.snapshots[CONTROL_CORP_ID]!,
};
test("optional privileged hook preserves exact native action sequence/events/final hash and gives defensive copies", async () => {
  const config = {
    seed: binding.seed,
    matchId: binding.matchId,
    maxActions: 12,
    runnerDeck: captureValidated.decks[RUNNER_ID]!,
    corpDeck: captureValidated.decks[CONTROL_CORP_ID]!,
    runnerDeckMetadata: captureDecks.runner.publicMetadata,
    corpDeckMetadata: captureDecks.corp.publicMetadata,
    runnerControllerMode: "current_candidate" as const,
    corpControllerMode: "current_candidate" as const,
  };
  const baseline = simulateAiGame(config);
  const writer = createCaptureWriter(trace, binding);
  try {
    summary = simulateAiGame({
      ...config,
      diagnosticAppliedActionCapture(frame) {
        if (!first) first = structuredClone(frame);
        writer.capture(frame);
        frame.stateAfter.corp.credits = 999999;
        frame.stateBefore.runner.grip.splice(0);
        frame.input.legalActions.splice(0);
        frame.decision.reasonCode = "mutation-must-not-escape";
      },
    });
  } finally {
    writer.close();
  }
  assert.deepEqual(summary, baseline);
  assert.equal(writer.count, baseline.actions);
  assert.equal(
    (await auditCapture(trace, binding, summary, captureDecks)).actions,
    baseline.actions,
  );
  assert.ok(!JSON.stringify(summary).includes("stateBefore"));
  assert.ok(!JSON.stringify(summary).includes("mutation-must-not-escape"));
});

test("physical trace auditor fails closed for missing actor/plan, stale commands, events and header", async () => {
  assert.ok(first);
  const lines = readFileSync(trace, "utf8")
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line));
  const original = lines[1] as CapturedAction;
  validateCapturedAction(original, first.stateBefore, 0, captureDecks);
  const noPlan = structuredClone(original);
  delete noPlan.decision.decisionDebug!.planFirstDecision;
  assert.throws(
    () => validateCapturedAction(noPlan, first!.stateBefore, 0, captureDecks),
    /TRACE_PLAN_MISSING_OR_STALE/,
  );
  const noOffers = structuredClone(original);
  noOffers.input.legalActions = [];
  assert.throws(
    () => validateCapturedAction(noOffers, first!.stateBefore, 0, captureDecks),
    /TRACE_OFFERS_BINDING/,
  );
  const badEvents = structuredClone(original);
  badEvents.events = [];
  assert.throws(
    () =>
      validateCapturedAction(badEvents, first!.stateBefore, 0, captureDecks),
    /TRACE_EVENT_BINDING/,
  );
  const stale = structuredClone(original);
  if (stale.application.kind === "direct")
    stale.application.command.clientKnownStateVersion += 1;
  assert.throws(
    () => validateCapturedAction(stale, first!.stateBefore, 0, captureDecks),
    /TRACE_COMMAND_BINDING/,
  );
  const missing = join(temporary, "missing.trace.jsonl");
  write(missing, JSON.stringify(lines[0]) + "\n");
  await assert.rejects(
    auditCapture(missing, binding, summary, captureDecks),
    /TRACE_INCOMPLETE/,
  );
  await assert.rejects(
    auditCapture(trace, { ...binding, seed: "wrong" }, summary, captureDecks),
    /TRACE_HEADER_BINDING/,
  );
});

test("actor snapshot cannot certify its own changed but runtime-valid card quantity", () => {
  assert.ok(first);
  const row: CapturedAction = JSON.parse(
    readFileSync(trace, "utf8").split("\n")[1]!,
  );
  const snapshot = (row.input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot!;
  snapshot.cards[0]!.quantity += 1;
  assert.doesNotThrow(() =>
    assertValidAiDeckSnapshotForRuntime(snapshot, { side: row.side }),
  );
  assert.throws(
    () => validateCapturedAction(row, first!.stateBefore, 0, captureDecks),
    /TRACE_DECK_SNAPSHOT_BINDING/,
  );
});

test("a different valid actor card list and a wrong initial job deck are rejected independently", async () => {
  assert.ok(first);
  const row: CapturedAction = JSON.parse(
    readFileSync(trace, "utf8").split("\n")[1]!,
  );
  const snapshot = (row.input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot!;
  const other = captureValidated.snapshots.candidate!;
  // A different well-formed own list, with original metadata/bindings retained.
  const alternateJob = assignment();
  const alternateRunner = deck("standard_runner_bit_denial_lock");
  alternateJob.decks = alternateJob.decks.map((entry) =>
    entry.id === RUNNER_ID ? alternateRunner : entry,
  );
  for (const variant of alternateJob.variants)
    variant.runnerDeckId = alternateRunner.id;
  const alternateValidated = validateAssignmentDecks(
    fixture,
    parsePlaytestAssignment(alternateJob),
  );
  snapshot.cards = alternateValidated.snapshots[alternateRunner.id]!.cards.map(
    (card) => ({
      ...card,
    }),
  );
  assert.doesNotThrow(() =>
    assertValidAiDeckSnapshotForRuntime(snapshot, { side: row.side }),
  );
  assert.throws(
    () => validateCapturedAction(row, first!.stateBefore, 0, captureDecks),
    /TRACE_DECK_SNAPSHOT_BINDING/,
  );
  await assert.rejects(
    auditCapture(trace, binding, summary, { ...captureDecks, corp: other }),
    /TRACE_INITIAL_DECK_BINDING/,
  );
  const lines = readFileSync(trace, "utf8").trimEnd().split("\n");
  const header = JSON.parse(lines[0]!);
  const identity = header.state.cardInstances[header.state.runner.identity];
  const card = Object.values(header.state.cardInstances).find(
    (value: any) =>
      value.owner === "runner" && value.instanceId !== identity.instanceId,
  ) as any;
  card.definitionId = identity.definitionId;
  lines[0] = JSON.stringify(header);
  const modified = join(temporary, "wrong-initial-deck.trace.jsonl");
  write(modified, lines.join("\n") + "\n");
  await assert.rejects(
    auditCapture(modified, binding, summary, captureDecks),
    /TRACE_INITIAL_DECK_BINDING/,
  );
});

test("Registry registration/allocation/import is isolated and idempotent against explicit test database", async () => {
  const db = join(temporary, "registry/test.sqlite");
  const jobId = "isolated-set-playtest-contract";
  registryCommand(
    root,
    [
      "register-job",
      "--job-id",
      jobId,
      "--worktree",
      temporary,
      "--branch",
      "test",
    ],
    db,
  );
  const allocated = registryCommand(
    root,
    ["allocate", "--kind", "pairing", "--job-id", jobId],
    db,
  );
  const measured = simulateAiGame({
    seed: "fixture-seed",
    matchId: "fixture-match",
    maxActions: 4,
    runnerDeck: captureValidated.decks[RUNNER_ID]!,
    corpDeck: captureValidated.decks[CONTROL_CORP_ID]!,
    runnerDeckMetadata: captureDecks.runner.publicMetadata,
    corpDeckMetadata: captureDecks.corp.publicMetadata,
    deckPerformance: (game) =>
      recordPlaytestPerformance(db, "a".repeat(40), captureDecks, game),
  });
  assert.equal(measured.terminationKind, "action_limit");
  const bundle = {
    schemaVersion: 1,
    pairing: {
      id: allocated.id,
      title: "isolated fixture",
      jobId,
      fullReviewMarkdown: "Native isolated test",
    },
    games: [
      {
        key: "fixture-1",
        seed: "fixture-seed",
        matchId: "fixture-match",
        stateHash: measured.finalStateHash,
        winner: "Aborted",
      },
    ],
    cases: [],
    fixes: [],
    clusters: [],
  };
  const input = join(temporary, "bundle.json");
  write(input, JSON.stringify(bundle));
  registryCommand(root, ["upsert", "--input", input], db);
  registryCommand(root, ["upsert", "--input", input], db);
  const exported = registryCommand(
    root,
    ["export", "--pairings", allocated.id],
    db,
  );
  assert.deepEqual(
    exported.pairings.map((row: Record<string, unknown>) => [
      row.pairing_id,
      row.job_id,
    ]),
    [[allocated.id, jobId]],
  );
  assert.deepEqual(
    exported.games.map((row: Record<string, unknown>) => [
      row.pairing_id,
      row.game_key,
      row.seed,
      row.match_id,
      row.state_hash,
      row.winner,
    ]),
    [
      [
        allocated.id,
        bundle.games[0]!.key,
        bundle.games[0]!.seed,
        bundle.games[0]!.matchId,
        measured.finalStateHash,
        bundle.games[0]!.winner,
      ],
    ],
  );
  const secondExport = registryCommand(
    root,
    ["export", "--pairings", allocated.id],
    db,
  );
  assert.equal(sameRegistryEvidence(exported, secondExport), true);
  const changedTimestamp = structuredClone(exported);
  changedTimestamp.generatedAt = "2099-01-01T00:00:00.000Z";
  assert.equal(sameRegistryEvidence(exported, changedTimestamp), true);
  const changedEvidence = structuredClone(secondExport);
  changedEvidence.games[0].seed = "different-seed";
  assert.equal(sameRegistryEvidence(exported, changedEvidence), false);
  registryCommand(
    root,
    ["complete-job", "--job-id", jobId, "--status", "completed"],
    db,
  );
  assert.equal(registryCommand(root, ["check", "--json"], db).ok, true);
  const proof = await savePlaytestEvidence(db, jobId, [allocated.id], exported);
  assert.equal(proof.backup, db + ".isolated-backup.sqlite");
  assert.equal(proof.backupSha256, sha256(readFileSync(proof.backup)));
  await assert.rejects(
    savePlaytestEvidence(db, jobId, [allocated.id], changedEvidence),
    /REGISTRY_BACKUP_MISMATCH/,
  );
  assert.equal(proof.backupSha256, sha256(readFileSync(proof.backup)));
});

const runnerSpec =
  "packages/cards/src/specs/maintenance-window/mw_r17_service-retainer.card-spec.ts";
const runnerArtifactSource = "source/runner-artifact.json";
write(join(fixture, runnerSpec), readFileSync(join(root, runnerSpec)));
write(
  join(fixture, runnerArtifactSource),
  JSON.stringify({
    id: "test-revision-r17",
    artifactId: "card:mw-r17",
    hash: "64b8e884c49b87c497b00c8670fbce0aa047dd3043b4618ada4e249535225bc2",
    content: {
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
        subtypes: ["connection"],
        unique: true,
      },
      texts: {
        de: {
          title: "Ein paar gute Kunden",
          subtitle: null,
          rulesText: "Erhalte zu Beginn jedes deiner Züge 1 Credit.",
        },
        en: {
          title: "A Few Good Clients",
          subtitle: null,
          rulesText: "Gain 1 credit at the start of each of your turns.",
        },
      },
      designNotes:
        "Independent literal Runner binding fixture, not actual game evidence.",
    },
  }),
);
function runnerAssignment() {
  const value = assignment();
  const controlRunner = value.decks.find((entry) => entry.id === RUNNER_ID)!;
  const candidateRunner = structuredClone(controlRunner);
  candidateRunner.id = "runner-candidate";
  candidateRunner.cards[0]!.quantity -= 1;
  candidateRunner.cards = candidateRunner.cards.filter(
    (entry) => entry.quantity > 0,
  );
  candidateRunner.cards.push({ id: 625, quantity: 1 });
  const corp = value.decks.find((entry) => entry.id === CONTROL_CORP_ID)!;
  value.decks = [controlRunner, candidateRunner, corp];
  value.cards = [
    {
      artifactId: "card:mw-r17",
      revisionId: "test-revision-r17",
      artifactHash:
        "64b8e884c49b87c497b00c8670fbce0aa047dd3043b4618ada4e249535225bc2",
      definitionId: 625,
      artifactSource: ref(runnerArtifactSource),
      spec: ref(runnerSpec),
    },
  ];
  value.variants = [
    {
      key: "control",
      label: "Runner control",
      kind: "control",
      runnerDeckId: controlRunner.id,
      corpDeckId: corp.id,
    },
    {
      key: "runner",
      label: "Runner candidate",
      kind: "candidate",
      runnerDeckId: candidateRunner.id,
      corpDeckId: corp.id,
    },
  ];
  return value;
}

test("Runner candidates link independent immutable decks and reuse the unchanged opponent once", () => {
  const job = parsePlaytestAssignment(runnerAssignment());
  const validated = validateAssignmentDecks(fixture, job);
  assert.equal(job.decks.length, 3);
  assert.equal(job.variants[0]!.corpDeckId, job.variants[1]!.corpDeckId);
  assert.equal(validated.decks[RUNNER_ID]!.side, "runner");
  assert.equal(
    validated.decks["runner-candidate"]!.cards.find((entry) => entry.id === 625)
      ?.quantity,
    1,
  );
  assert.equal(
    validated.decks[RUNNER_ID]!.cards.some((entry) => entry.id === 625),
    false,
  );
  assert.equal(validated.snapshots["runner-candidate"]!.immutable, true);
  assert.equal(validated.snapshots["runner-candidate"]!.validation.ok, true);
  assert.equal(
    validated.snapshots[CONTROL_CORP_ID]!.deckHash,
    validated.snapshots[job.variants[1]!.corpDeckId]!.deckHash,
  );
  assert.notEqual(
    validated.snapshots[RUNNER_ID]!.deckHash,
    validated.snapshots["runner-candidate"]!.deckHash,
  );
});

test("deck references reject missing, duplicate, unused and wrong-side declarations", () => {
  for (const mutate of [
    (job: ReturnType<typeof runnerAssignment>) => {
      job.variants[1]!.runnerDeckId = "missing";
    },
    (job: ReturnType<typeof runnerAssignment>) => {
      job.variants[1]!.runnerDeckId = CONTROL_CORP_ID;
    },
    (job: ReturnType<typeof runnerAssignment>) => {
      job.decks.push(structuredClone(job.decks[0]!));
    },
    (job: ReturnType<typeof runnerAssignment>) => {
      job.decks.push({ ...structuredClone(job.decks[0]!), id: "unused" });
    },
  ]) {
    const value = runnerAssignment();
    mutate(value);
    assert.throws(
      () => parsePlaytestAssignment(value),
      /ASSIGNMENT_SCHEMA|VARIANT_DECK_BINDING/,
    );
  }
});

test("normal set cards are valid in controls and every declared target occurs in a candidate", () => {
  const withExperimentalControl = runnerAssignment();
  withExperimentalControl.variants[0]!.runnerDeckId = "runner-candidate";
  withExperimentalControl.decks = withExperimentalControl.decks.filter(
    (entry) => entry.id !== RUNNER_ID,
  );
  assert.doesNotThrow(() =>
    validateAssignmentDecks(
      fixture,
      parsePlaytestAssignment(withExperimentalControl),
    ),
  );
  const absent = runnerAssignment();
  const candidate = absent.decks.find(
    (entry) => entry.id === "runner-candidate",
  )!;
  candidate.cards = structuredClone(
    absent.decks.find((entry) => entry.id === RUNNER_ID)!.cards,
  );
  assert.throws(
    () => validateAssignmentDecks(fixture, parsePlaytestAssignment(absent)),
    /EXPERIMENT_CARD_ABSENT/,
  );
});
