/** Preparation and read-only preflight. Never imports or calls runPlaytest. */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  parsePlaytestAssignment,
  validateAssignmentDecks,
  readBoundFile,
  requireFact,
  sha256,
} from "./lib/set-design-playtest-contract.ts";
import {
  captureSourceSnapshot,
  verifySourceManifest,
  verifySourceArchive,
  PLAYTEST_SOURCE_ROOTS,
  git,
} from "./lib/set-design-playtest-source.ts";
import {
  createRuntimeCardPool,
  createRuntimeCardsById,
} from "../packages/catalog/src/index.ts";
import { cardImplementationForDefinitionId } from "../packages/engine/src/card-implementations/registry.ts";
import { catalogAiHintReadModelForCardId } from "../packages/ai/src/catalog-ai-hint-authority.ts";
import type { CardDefinitionId } from "../packages/shared/src/index.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const expectedRoot =
  "C:/Users/Lui/.codex/worktrees/c22-p10-r3-four-game-preparation-r2-20261129/NETGRID";
const branch = "codex/c22-p10-r3-four-game-preparation-r2-20261129";
const baseCommit = "5b751d47e732f1514978fd5a2717a540ec7225a4";
const jobId =
  "mw-c22-floodgate-maintenance-countertrial-p10-r3-reservefix-20261129-a";
const local = "data/local/c22-p10-r3-four-game-preparation-r2";
const inputs = `${local}/inputs`;
const report =
  "docs/Berichte/Setdesign-Floodgate-Maintenance-Countertrial-P10-R3-Reservefix-R2-2026-11-29";
const frozenManifestHash =
  "7340e3a622fa70b4e7aec3c6588c1926ade74dffa4fd909e4649ef23bd25446c";
const peerHash =
  "f84274332abf375ddbee25c502f3e2130b6ca32757ebcadce804320ecc212bb8";
const ownerPath = "packages/ai/src/corp/defense/corp-defense-domain-signals.ts";
const ownerHash =
  "b907278fb178483606727fef22d4fec605e5557a42ba888f62870daec4944e0b";
const contractPath =
  "docs/architecture/card-rules/maintenance-prototype-contract-v1.json";
const contractHash =
  "876ba41449b30dfa5e0b7927a45f67e59f9dc6759c7f7b3b650eef9b86bfd3eb";
const mode = process.argv[2];
const read = (p: string): any =>
  JSON.parse(
    fs.readFileSync(path.resolve(root, p), "utf8").replace(/^\uFEFF/, ""),
  );
const ref = (p: string) => ({
  path: p,
  sha256: sha256(fs.readFileSync(path.resolve(root, p))),
});
const save = (p: string, value: unknown) =>
  fs.writeFileSync(
    path.resolve(root, p),
    JSON.stringify(value, null, 2) + "\n",
    { flag: "wx" },
  );
const ensure = (condition: unknown, message: string): void =>
  requireFact(condition, "C22_COUNTERTRIAL_PREFLIGHT", message);
const hashFile = async (p: string): Promise<string> => {
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(path.resolve(root, p)))
    hash.update(chunk);
  return hash.digest("hex");
};
ensure(
  ["prepare", "check", "validate-inputs"].includes(mode ?? ""),
  "Use prepare, check or validate-inputs",
);
ensure(
  path.resolve(root).toLowerCase() === path.resolve(expectedRoot).toLowerCase(),
  "Wrong checkout",
);
ensure(
  path.resolve(process.cwd()).toLowerCase() ===
    path.resolve(root).toLowerCase(),
  "Wrong working directory",
);
ensure(git(root, ["branch", "--show-current"]) === branch, "Wrong branch");
ensure(
  process.env.NETGRID_ENABLE_TEST_CARDS === "true",
  "Explicit NETGRID_ENABLE_TEST_CARDS=true required",
);
ensure(
  process.env.NETGRID_RUNTIME_PROFILE === "development",
  "Explicit NETGRID_RUNTIME_PROFILE=development required",
);
ensure(
  process.version === "v24.22.1",
  "This package is bound to Node v24.22.1",
);
git(root, ["merge-base", "--is-ancestor", baseCommit, "HEAD"]);
ensure(
  ref(`${inputs}/freeze-p10-r3.manifest.json`).sha256 === frozenManifestHash,
  "Freeze changed",
);
ensure(
  ref(`${inputs}/peer-review-r3.json`).sha256 === peerHash,
  "Peer changed",
);
const frozen = read(`${inputs}/freeze-p10-r3.manifest.json`),
  peer = read(`${inputs}/peer-review-r3.json`);
ensure(
  frozen.commit === baseCommit &&
    peer.status === "accepted" &&
    peer.sourceAudit.manifestSHA256 === frozenManifestHash,
  "Acceptance binding invalid",
);
const inventory: Array<{ path: string; sha256: string; bytes: number }> = read(
  `${inputs}/product-source-inventory.json`,
);
ensure(
  inventory.length === 5109 &&
    ref(`${inputs}/product-source-inventory.json`).sha256 ===
      frozen.productInventory.sha256,
  "Product inventory drift",
);
for (const file of inventory)
  ensure(
    readBoundFile(root, file).length === file.bytes,
    `Product source size drift: ${file.path}`,
  );
ensure(
  ref(ownerPath).sha256 === ownerHash,
  "Actual paid-profile reserve owner missing or changed",
);
ensure(ref(contractPath).sha256 === contractHash, "M1–M10 contract changed");
const prototypeContract = read(contractPath);
const findIds = (value: any): string[] =>
  !value || typeof value !== "object"
    ? []
    : [
        ...(typeof value.id === "string" && /^M(?:[1-9]|10)$/.test(value.id)
          ? [value.id]
          : []),
        ...Object.values(value).flatMap(findIds),
      ];
ensure(
  isDeepStrictEqual(
    findIds(prototypeContract),
    Array.from({ length: 10 }, (_, i) => `M${i + 1}`),
  ),
  "Expected exact M1–M10 rules",
);

const dependencyBindings: Array<{
  from: string;
  dependency: string;
  target: string;
}> = [];
for (const name of [
  "ai",
  "engine",
  "shared",
  "cards",
  "runtime-data",
  "catalog",
  "decks",
]) {
  const from = `packages/${name}`;
  for (const dependency of Object.keys(
    read(`${from}/package.json`).dependencies ?? {},
  ).filter((name) => name.startsWith("@netgrid/"))) {
    const target = fs.realpathSync(
      path.resolve(root, from, "node_modules", dependency),
    );
    ensure(
      target.toLowerCase() ===
        path.resolve(root, `packages/${dependency.slice(9)}`).toLowerCase(),
      `Foreign workspace dependency: ${from}/${dependency}`,
    );
    dependencyBindings.push({ from, dependency, target });
  }
}
const runtimeEntrypoints = [
  [
    "packages/ai/package.json",
    "@netgrid/engine",
    "packages/engine/src/index.ts",
  ],
  [
    "packages/ai/package.json",
    "@netgrid/cards/planning",
    "packages/cards/src/planning/index.ts",
  ],
  [
    "packages/engine/package.json",
    "@netgrid/cards/engine",
    "packages/cards/src/engine/index.ts",
  ],
  [
    "packages/catalog/package.json",
    "@netgrid/cards/server",
    "packages/cards/src/server/index.ts",
  ],
];
for (const [from, dependency, expected] of runtimeEntrypoints) {
  const actual = fs.realpathSync(
    createRequire(path.resolve(root, from!)).resolve(dependency!),
  );
  ensure(
    actual.toLowerCase() === path.resolve(root, expected!).toLowerCase(),
    `Foreign runtime entrypoint: ${dependency}`,
  );
}

const definitionId = 626 as CardDefinitionId;
const all = createRuntimeCardsById(),
  base = createRuntimeCardPool({ excludedSetIds: ["testset"] }).cardsById;
ensure(
  all[626]?.setId === "testset" &&
    all[626]?.statuses.ai_supported === true &&
    all[626]?.statuses.engine_supported === true,
  "626 not natively registered",
);
ensure(base[626] === undefined, "626 escaped isolated testset");
const implementation = cardImplementationForDefinitionId(definitionId);
ensure(
  implementation?.cardDefinitionId === 626 &&
    implementation.maintenance !== undefined,
  "Actual Engine implementation missing",
);
const hint = catalogAiHintReadModelForCardId(definitionId);
ensure(
  hint?.hint.effects?.some(
    (effect) =>
      effect.target ===
        "maintenance.current_access_trash_surcharge_replacing_own_passive" &&
      effect.amount === 4 &&
      effect.finite === true,
  ),
  "Real generated Maintenance hint missing",
);
for (const fingerprint of [
  hint?.provenance.cardRulesFingerprint,
  hint?.provenance.planningAnnotationsFingerprint,
  hint?.provenance.evidenceFingerprint,
])
  ensure(
    typeof fingerprint === "string" &&
      fingerprint.length > 8 &&
      !/^0+$/.test(fingerprint),
    "Missing real native fingerprint",
  );
const simulation = await import("../packages/ai/src/product-simulation.ts");
ensure(
  typeof simulation.simulateAiGame === "function",
  "Actual product simulation composition unavailable",
);

const previous = read(`${inputs}/p8-assignment.json`),
  original = read(`${inputs}/original-assignment.json`);
const changedFields = ["jobId", "question", "sourceManifest"];
for (const key of Object.keys(previous).filter(
  (key) => !changedFields.includes(key),
))
  ensure(
    isDeepStrictEqual(previous[key], original[key]) || key === "cards",
    `Original/P8 assignment mismatch: ${key}`,
  );
ensure(
  previous.cards[0].artifactSource.sha256 ===
    original.cards[0].artifactSource.sha256,
  "Original artifact bytes differ",
);
ensure(
  isDeepStrictEqual(previous.seeds, [
    "mw-c22-floodgate-pilot-20261128-a",
    "mw-c22-floodgate-pilot-20261128-b",
  ]),
  "Wrong original seeds",
);
ensure(
  previous.maxActions === 2000 &&
    previous.ai.mode === "current_candidate" &&
    previous.ai.difficulty === "hard" &&
    previous.ai.runnerProfileId === "runner-ai-v1.4.2-normal" &&
    previous.ai.corpProfileId === "corp-ai-v1.4.2-normal",
  "Wrong limits/profiles",
);
ensure(
  previous.decks.length === 3 && previous.variants.length === 2,
  "Wrong study dimensions",
);
const control = previous.decks.find(
    (deck: any) => deck.id === "standard_corp_mph465dv",
  ),
  candidate = previous.decks.find(
    (deck: any) => deck.id === "c22_floodgate_mumie_candidate_20261128",
  );
const counts = (deck: any): Map<number, number> =>
  new Map(deck.cards.map((entry: any) => [entry.id, entry.quantity]));
const delta = [
  ...new Set<number>([...counts(control).keys(), ...counts(candidate).keys()]),
]
  .map((id) => [
    id,
    (counts(candidate).get(id) ?? 0) - (counts(control).get(id) ?? 0),
  ])
  .filter(([, quantity]) => quantity !== 0)
  .sort(([a], [b]) => a! - b!);
ensure(
  isDeepStrictEqual(delta, [
    [565, -1],
    [585, -1],
    [626, 2],
  ]),
  "Candidate delta is not exactly 565−1/585−1/626+2",
);
const validatedPrevious = validateAssignmentDecks(
  root,
  parsePlaytestAssignment(previous),
);
for (const [id, snapshot] of Object.entries(validatedPrevious.snapshots))
  ensure(
    snapshot.validation.ok && snapshot.validation.totalCards === 45,
    `Original deck invalid: ${id}`,
  );
if (mode === "validate-inputs") {
  console.log(
    JSON.stringify({
      status: "bound_inputs_and_native_registration_valid",
      productSources: inventory.length,
      nativeHintProvenance: hint!.provenance,
      dependencyBindings: dependencyBindings.length,
      decks: Object.keys(validatedPrevious.snapshots),
      gamesStarted: 0,
      registryOperations: 0,
    }),
  );
  process.exit(0);
}

const sourceExtras = [
  ...new Set<string>([
    ...read(`${inputs}/p8-source-manifest.json`).extraFiles,
    ...inventory
      .filter(
        (file) =>
          !PLAYTEST_SOURCE_ROOTS.some(
            (sourceRoot) =>
              file.path === sourceRoot ||
              file.path.startsWith(`${sourceRoot}/`),
          ),
      )
      .map((file) => file.path),
    ...fs
      .readdirSync(path.resolve(root, inputs))
      .map((name) => `${inputs}/${name}`),
    `${local}/input-provenance.json`,
    contractPath,
    "scripts/prepare-c22-p10-r3-countertrial-inputs.py",
    "scripts/prepare-c22-p10-r3-countertrial.mts",
    "scripts/start-c22-p10-r3-countertrial.ps1",
    "scripts/test-c22-p10-r3-admission-expiry.ps1",
    "docs/set-design/c22-p10-r3-countertrial-preparation.md",
  ]),
].sort();
for (const file of sourceExtras)
  ensure(
    fs.statSync(path.resolve(root, file)).isFile(),
    `Missing source extra: ${file}`,
  );
if (mode === "prepare") {
  ensure(
    !fs.existsSync(path.resolve(root, report)),
    "Fresh report directory required",
  );
  const binding = await captureSourceSnapshot(
    root,
    path.resolve(root, report),
    sourceExtras,
  );
  const next = {
    ...structuredClone(previous),
    jobId,
    question:
      "Genau ein separat freizugebender C22-P10-R3-Reservefix-Vier-Spiel-Gegenversuch: zwei unveränderte Originalseeds × unveränderte Mumie / ausschließlich 565−1,585−1,626+2. Alle vier Spiele verwenden denselben vollständigen P10-R3-Quellstand einschließlich des tatsächlichen Paid-Profile-Reserveowners. C22-Fassung, M1–M10, normale R&D-Express–Switchyard-Liste, Formate, Profile und Aktionsgrenze bleiben unverändert. Keine Ersatzseeds, automatische Fortsetzung oder zusätzliche Serie. Ein echter technischer Abbruch bleibt diagnostische Evidence; keine Balance-, Pool- oder allgemeine Bereitschaftsfreigabe. Angebote, Auswahl, Installation, Rez, Wartung und Reparatur werden getrennt von Deckanwesenheit ausgewertet. Omni-Empfängerwerte bei Normalcash 8/9/10 und übrige nicht zertifizierte Domänen bleiben offen und fail-closed.",
    sourceManifest: binding,
  };
  const assignment = parsePlaytestAssignment(next),
    validated = validateAssignmentDecks(root, assignment);
  const old = validateAssignmentDecks(root, parsePlaytestAssignment(previous));
  const logical = (snapshot: any) => {
    const value = structuredClone(snapshot);
    delete value.deckSnapshotId;
    delete value.deckHash;
    delete value.publicMetadata.deckHash;
    return value;
  };
  for (const [id, snapshot] of Object.entries(validated.snapshots)) {
    ensure(
      snapshot.validation.ok && snapshot.validation.totalCards === 45,
      `Invalid 45-card deck: ${id}`,
    );
    ensure(
      isDeepStrictEqual(logical(snapshot), logical(old.snapshots[id])),
      `Deck snapshot body changed: ${id}`,
    );
  }
  const source = verifySourceManifest(root, binding);
  for (const entry of inventory)
    ensure(
      source.files.some(
        (file) => file.path === entry.path && file.sha256 === entry.sha256,
      ),
      `Frozen product source missing from snapshot: ${entry.path}`,
    );
  const previousSource = read(`${inputs}/p8-source-manifest.json`);
  const previousByPath = new Map<string, { path: string; sha256: string }>(
    previousSource.files.map((file: any) => [file.path, file]),
  );
  const newByPath = new Map(source.files.map((file) => [file.path, file]));
  const byteIdentical = source.files.filter(
    (file) => previousByPath.get(file.path)?.sha256 === file.sha256,
  );
  const modified = source.files
    .filter(
      (file) =>
        previousByPath.has(file.path) &&
        previousByPath.get(file.path)!.sha256 !== file.sha256,
    )
    .map((file) => ({
      path: file.path,
      previousSHA256: previousByPath.get(file.path)!.sha256,
      newSHA256: file.sha256,
    }));
  const added = source.files.filter((file) => !previousByPath.has(file.path));
  const removed = previousSource.files.filter(
    (file: any) => !newByPath.has(file.path),
  );
  save(`${report}/source-comparison.json`, {
    schemaVersion: "netgrid.c22-p10-r3-source-comparison.v1",
    previousManifest: ref(`${inputs}/p8-source-manifest.json`),
    newManifest: binding,
    byteIdenticalCount: byteIdentical.length,
    byteIdenticalInventorySHA256: sha256(JSON.stringify(byteIdentical)),
    modified,
    added,
    removed,
    r3VsR2: {
      unchangedProductSourceCount: frozen.unchangedR2ProductSources,
      changedOrAdded: frozen.changes,
    },
  });
  ensure(
    source.files.some(
      (entry) => entry.path === ownerPath && entry.sha256 === ownerHash,
    ),
    "Paid-profile owner not archived",
  );
  ensure(
    source.files.some(
      (entry) => entry.path === contractPath && entry.sha256 === contractHash,
    ),
    "M1–M10 not archived",
  );
  save(`${report}/assignment.json`, assignment);
  save(`${report}/preflight-deck-snapshots.json`, validated.snapshots);
  save(`${report}/countertrial-preflight.json`, {
    schemaVersion: "netgrid.c22-p10-r3-countertrial-preflight.v1",
    status: "prepared_awaiting_root_review_and_single_execution_admission",
    jobId,
    worktree: path.resolve(root),
    branch,
    baseCommit,
    preparationCommit: source.commit,
    assignment: ref(`${report}/assignment.json`),
    sourceManifest: binding,
    archive: source.archive,
    sourceFileCount: source.files.length,
    executionSourceFingerprint: sha256(JSON.stringify(source.files)),
    frozenProductInventory: ref(`${inputs}/product-source-inventory.json`),
    exactFrozenProductSources: inventory.length,
    sourceComparison: ref(`${report}/source-comparison.json`),
    acceptedFreeze: ref(`${inputs}/freeze-p10-r3.manifest.json`),
    acceptedPeer: ref(`${inputs}/peer-review-r3.json`),
    inputProvenance: ref(`${local}/input-provenance.json`),
    previousAssignment: ref(`${inputs}/p8-assignment.json`),
    originalAssignment: ref(`${inputs}/original-assignment.json`),
    unchangedAssignmentFields: Object.keys(previous).filter(
      (key) => !changedFields.includes(key),
    ),
    changedAssignmentFields: changedFields,
    paidProfileOwner: ref(ownerPath),
    prototypeContract: ref(contractPath),
    maintenanceRules: findIds(prototypeContract),
    card: assignment.cards[0],
    seeds: assignment.seeds,
    variants: assignment.variants,
    ai: assignment.ai,
    maxActions: assignment.maxActions,
    deckDelta: delta,
    snapshots: Object.entries(validated.snapshots).map(([id, snapshot]) => ({
      id,
      snapshotId: snapshot.deckSnapshotId,
      deckHash: snapshot.deckHash,
      previousDeckHash: old.snapshots[id]!.deckHash,
      count: snapshot.validation.totalCards,
      agendaPoints: snapshot.validation.agendaPoints ?? null,
      logicalBodyUnchanged: true,
    })),
    snapshotsHash: sha256(JSON.stringify(validated.snapshots)),
    dependencyBindings,
    runtimeEntrypoints,
    nativeRegistration: {
      isolatedDefinitionId: 626,
      actualEngineImplementation: true,
      actualCatalogAiSupport: true,
      ordinaryPoolExcludes626: true,
      hintProvenance: hint!.provenance,
      simulateEntrypoint:
        "packages/ai/src/product-simulation.ts#simulateAiGame",
      actualProductSimulationImportedWithoutExecution: true,
      adapter: ref("scripts/run-set-design-playtest.ts"),
      customRegistrationOrMock: false,
    },
    start: {
      script: ref("scripts/start-c22-p10-r3-countertrial.ps1"),
      operator: "/root/studio_qualitaet",
      admissionRequired: true,
      serialRegistryWindowRequired: true,
      freshJobAndTwoNewPairingsRequired: true,
      resumeOrSecondAttemptAuthorized: false,
    },
    expectedGames: 4,
    gamesStarted: 0,
    registryOperations: 0,
    liveOrIntegrationOperations: 0,
  });
}

const preflight = read(`${report}/countertrial-preflight.json`),
  assignment = parsePlaytestAssignment(read(`${report}/assignment.json`));
readBoundFile(root, preflight.assignment);
ensure(
  assignment.jobId === jobId &&
    preflight.preparationCommit === git(root, ["rev-parse", "HEAD"]),
  "Commit/job drift",
);
for (const key of Object.keys(previous).filter(
  (key) => !changedFields.includes(key),
))
  ensure(
    isDeepStrictEqual((assignment as any)[key], previous[key]),
    `Unexpected assignment change: ${key}`,
  );
const source = verifySourceManifest(root, assignment.sourceManifest);
ensure(
  isDeepStrictEqual(source.roots, PLAYTEST_SOURCE_ROOTS) &&
    source.commit === preflight.preparationCommit,
  "Source closure/commit mismatch",
);
const archive = `${report}/${source.archive.file}`;
ensure(
  fs.statSync(path.resolve(root, archive)).size === source.archive.bytes &&
    (await hashFile(archive)) === source.archive.sha256,
  "Archive changed",
);
await verifySourceArchive(path.resolve(root, archive), source.files);
for (const binding of [
  assignment.format,
  ...assignment.cards.flatMap((card) => [card.spec, card.artifactSource]),
  preflight.paidProfileOwner,
  preflight.prototypeContract,
  preflight.start.script,
])
  ensure(
    source.files.some(
      (entry) => entry.path === binding.path && entry.sha256 === binding.sha256,
    ),
    `Missing archive binding: ${binding.path}`,
  );
ensure(
  sha256(JSON.stringify(source.files)) === preflight.executionSourceFingerprint,
  "Execution fingerprint changed",
);
const validated = validateAssignmentDecks(root, assignment);
ensure(
  sha256(JSON.stringify(validated.snapshots)) === preflight.snapshotsHash &&
    sha256(JSON.stringify(read(`${report}/preflight-deck-snapshots.json`))) ===
      preflight.snapshotsHash,
  "Snapshot changed",
);
for (const file of [
  "run-state.json",
  "registry-reservation.json",
  "start-attempt.json",
  "process-handoff.json",
  ".playtest-owner.lock",
])
  ensure(
    !fs.existsSync(path.resolve(root, report, file)),
    `Attempt already touched: ${file}`,
  );
ensure(
  !fs
    .readdirSync(path.resolve(root, report))
    .some((file) => /\.(game|simulation)\.json$|\.trace\.jsonl/.test(file)),
  "Game output already exists",
);
console.log(
  JSON.stringify({
    status: "prepared_preflight_passed_no_execution_authorized",
    jobId,
    commit: source.commit,
    assignment: preflight.assignment,
    sourceManifest: assignment.sourceManifest,
    archive: source.archive,
    sourceFiles: source.files.length,
    actualFrozenProductSources: inventory.length,
    executionSourceFingerprint: preflight.executionSourceFingerprint,
    nativeCardFingerprints: hint!.provenance,
    expectedGames: 4,
    gamesStarted: 0,
    registryOperations: 0,
  }),
);
