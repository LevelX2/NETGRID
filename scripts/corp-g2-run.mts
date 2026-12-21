import {
  planG2Budget,
  aggregateG2Evaluation,
  type G2EvaluationRow,
  type G2Lane,
} from "./corp-g2-stats.mts";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  lstatSync,
  mkdirSync,
  writeFileSync,
  realpathSync,
} from "node:fs";
import { resolve, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildSync } from "esbuild";
import {
  compareG2,
  selectG2,
  validateRestoredReplay,
  G2_REFERENCE,
  type G2Game,
  type Target,
} from "./corp-g2-native.mts";
import {
  designDecks,
  developmentStarts,
  openExternalStarts,
  type FamilyPlan,
  type Origin,
  type ExternalSeal,
  type FrozenSelection,
} from "./corp-g2-design.mts";
import {
  openG2Store,
  assessPilot,
  type PilotRow,
  type AttemptResult,
} from "./corp-g2-storage.mts";
import {
  fitG2,
  g2TrainingRows,
  G2_FIT_CONFIG,
  G2_FEATURES,
  assertG2Model,
  type G2Origin,
  type G2FrozenModel,
} from "./corp-g2-fit.mts";

const repo = fileURLToPath(new URL("../", import.meta.url)).replace(
  /[/\\]$/u,
  "",
);
const base = "8ddc8722618300180bcd44b3a3499eef849d2aac";
const empiricalTree = "eb41b45c2ca17a0a7bb88fedc594495a32dab3a4";
const id = "g2-8ddc872261-ice-v1";
const limitSeconds = 420,
  heapMiB = 460;
const algorithm = "single-free-window-stratified-rank-v1";
const publicInputs = [
  "corp-paired-decks.mts",
  "corp-paired-native.mts",
  "corp-paired-model.mts",
  "corp-paired-evaluation-v2-native.mts",
  "corp-g2-native.mts",
  "corp-g2-observation.mts",
  "corp-g2-storage.mts",
  "corp-g2-stats.mts",
  "corp-g2-worker.mts",
  "corp-g2-design.mts",
  "corp-g2-fit.mts",
  "corp-g2-run.mts",
];
const [mode, dir, arg, arg2, arg3] = process.argv.slice(2);
assert(
  dir &&
    [
      "seal",
      "budget",
      "book-diagnostics",
      "pilot",
      "status",
      "restore",
      "training",
      "fit",
      "external",
      "compare",
      "control",
      "recover",
    ].includes(mode ?? ""),
  "usage: corp-g2-run.mts {seal|pilot|status|restore|training|fit|control|external|compare|recover} /absolute/private/output [phase options]",
);
const root = resolve(dir);
assert(
  relative(repo, root).startsWith(".." + sep) && realpathSync(root) === root,
  "g2:private_output_required",
);
assert((lstatSync(root).mode & 0o077) === 0, "g2:private_output_permissions");
const read = <T,>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
const digest = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
function write(file: string, data: unknown) {
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n", {
    flag: "wx",
    flush: true,
    mode: 0o600,
  });
}
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const definitionSha256 = digest(
  JSON.stringify([
    publicInputs.map((f) => digest(readFileSync(join(repo, "scripts", f)))),
    G2_REFERENCE,
    G2_FIT_CONFIG,
    G2_FEATURES,
    algorithm,
  ]),
);
const manifestPath = join(root, "sealed-manifest.json");
const sealPath = join(root, "external-seal.json");
const plan = read<{
  id: string;
  pilot: Origin[];
  training: Record<"one" | "two", Origin[]>;
}>(join(root, "development-starts.json"));
assert.equal(plan.id, id);
const seal = read<ExternalSeal>(sealPath);
const binding = {
  schema: "netgrid-corp-g2-v1",
  id,
  base,
  empiricalTree,
  definitionSha256,
  node: process.version,
  pnpm: "10.33.2",
  lockfileSha256: digest(readFileSync(join(repo, "pnpm-lock.yaml"))),
  reference: G2_REFERENCE,
  limits: {
    workerBudgetSeconds: 360000,
    limitSeconds,
    heapMiB,
    maxActions: 600,
  },
  algorithm,
  publicInputs,
  modelCandidates: G2_FIT_CONFIG,
  features: G2_FEATURES,
  deckPlanSha256: digest(readFileSync(join(root, "family-plan.json"))),
  developmentSha256: digest(
    readFileSync(join(root, "development-starts.json")),
  ),
  externalSealSha256: seal.sealSha256,
  thresholds: {
    pilot: 80,
    reservePilot: 40,
    minPairFraction: 0.7,
    minInformative: 8,
    minPerHour: 2,
    maxTechnical: 0.05,
    secondMinExecuted: 0.4,
    secondRelativeGain: 0.15,
    minTraining: 360,
    minExternal: 120,
    practicalWinPp: 3,
  },
};
if (mode === "seal") {
  const empiricalCommit = git("log", "--format=%H %T")
    .split("\n")
    .map((line) => line.split(" "))
    .find(([, tree]) => tree === empiricalTree)?.[0];
  assert(empiricalCommit, "g2:empirical_commit_missing");
  assert.equal(git("rev-parse", empiricalCommit + "^"), base, "g2:base_parent");
  assert.equal(
    git("rev-parse", empiricalCommit + "^{tree}"),
    empiricalTree,
    "g2:empirical_tree",
  );
  assert(
    !git("status", "--porcelain", "--", "packages", "data", "pnpm-lock.yaml"),
    "g2:dirty_empirical_inputs",
  );
  const groups = designDecks(read<FamilyPlan>(join(root, "family-plan.json")));
  const expected = developmentStarts(groups, id);
  assert(
    digest(JSON.stringify(plan.pilot)) ===
      digest(JSON.stringify(expected.pilot)),
    "g2:presealed_pilot_disagrees",
  );
  for (const n of [1, 2] as const) {
    const actual = plan.training[n === 1 ? "one" : "two"];
    const wanted = Array.from({ length: 6 }, (_, i) =>
      expected.trainingRound(i + 1, n),
    ).flat();
    assert(
      digest(JSON.stringify(actual)) === digest(JSON.stringify(wanted)),
      "g2:presealed_training_disagrees",
    );
  }
  write(manifestPath, {
    binding,
    empiricalCommit,
    sourceStatus: git("status", "--porcelain"),
    workers:
      "private esbuild child with separate timeout and transactional ledger",
  });
  write(
    join(root, "empirical-package-trees.json"),
    git("ls-tree", empiricalCommit, "packages", "data", "pnpm-lock.yaml"),
  );
}
const manifest = read<{ binding: typeof binding; empiricalCommit: string }>(
  manifestPath,
);
const manifestSha256 = digest(readFileSync(manifestPath));
assert.deepEqual(manifest.binding, binding, "g2:incompatible_sealed_version");
assert.equal(
  git("ls-tree", "HEAD", "packages", "data", "pnpm-lock.yaml"),
  read(join(root, "empirical-package-trees.json")),
  "g2:production_tree_changed",
);
assert(
  !git("status", "--porcelain", "--", "packages", "data", "pnpm-lock.yaml"),
  "g2:production_dirty",
);
const matches = openG2Store(join(root, "checkpoints"), repo, {
  manifestSha256,
  id,
});
const artefacts = join(root, "played");
mkdirSync(artefacts, { recursive: true, mode: 0o700 });
assert(
  realpathSync(artefacts) === artefacts &&
    (lstatSync(artefacts).mode & 0o077) === 0,
  "g2:artifact_directory",
);
const build = () => {
  const bundleDir = join(root, "compiled-" + definitionSha256.slice(0, 12));
  mkdirSync(bundleDir, { recursive: true, mode: 0o700 });
  const file = join(bundleDir, "worker.cjs");
  if (!existsSync(file))
    buildSync({
      entryPoints: [join(repo, "scripts/corp-g2-worker.mts")],
      bundle: true,
      platform: "node",
      format: "cjs",
      outfile: file,
      logLevel: "silent",
    });
  return file;
};
type Saved =
  | {
      ok: true;
      seconds: number;
      artifact: { file: string; sha256: string; size: number };
      result: G2Game["result"];
      selection: ReturnType<typeof selectG2> | null;
    }
  | {
      ok: false;
      seconds: number;
      error: { name: string; message: string };
      maxRssKiB?: number;
    };
const modelPath = join(root, "frozen-model.json");
function game(result: AttemptResult<Saved>): G2Game | null {
  if (!result.data.ok) return null;
  const a = result.data.artifact;
  assert(/^[a-z0-9_-]+\.json\.gz$/.test(a.file), "g2:unsafe_artifact_name");
  const file = join(artefacts, a.file),
    st = lstatSync(file);
  assert(
    st.isFile() && (st.mode & 0o077) === 0 && st.size === a.size,
    "g2:artifact_permissions",
  );
  const bytes = readFileSync(file);
  assert.equal(digest(bytes), a.sha256, "g2:artifact_sha");
  const g = JSON.parse(gunzipSync(bytes).toString("utf8")) as G2Game;
  assert.equal(g.start.id, result.identity.origin, "g2:artifact_origin");
  return g;
}
function recorded(o: Origin, v: string) {
  return matches.load<Saved>({ origin: o.id, variant: v });
}
function execute(
  o: Origin,
  variant: string,
  lane: "A" | "B" | "T" | "C" | "C0",
  target?: Target,
  model?: G2FrozenModel,
) {
  const ready = recorded(o, variant);
  if (ready) return ready;
  const executable = build();
  const reservation = matches.reserve({ origin: o.id, variant }, limitSeconds);
  const output = join(
    artefacts,
    `${o.id}-${variant.toLowerCase()}-${reservation.attempt}.json.gz`,
  );
  const begin = performance.now();
  const child = spawnSync(
    process.execPath,
    [`--max-old-space-size=${heapMiB}`, executable],
    {
      input: JSON.stringify({
        start: o,
        lane,
        target,
        model,
        output,
        manifestSha256,
        repository: repo,
      }),
      cwd: repo,
      encoding: "utf8",
      timeout: limitSeconds * 1000,
      maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, NODE_DISABLE_COMPILE_CACHE: "1" },
    },
  );
  const elapsed = Math.min(limitSeconds, (performance.now() - begin) / 1000);
  let result: Saved;
  if (child.status === 0 && child.stdout.trim()) {
    try {
      result = JSON.parse(child.stdout) as Saved;
    } catch {
      result = {
        ok: false,
        seconds: elapsed,
        error: {
          name: "WorkerProtocol",
          message: "g2:unparseable_worker_result",
        },
      };
    }
  } else
    result = {
      ok: false,
      seconds: elapsed,
      error: {
        name: child.error?.name ?? "WorkerTermination",
        message:
          child.error?.message ?? `exit=${child.status};signal=${child.signal}`,
      },
    };
  const status =
    (child.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT"
      ? "timeout"
      : result.ok
        ? "completed"
        : "technical-error";
  matches.finish(reservation, { status, workerSeconds: elapsed, data: result });
  process.stderr.write(
    JSON.stringify({
      phase: o.phase,
      origin: o.id,
      variant,
      status,
      elapsed,
      workerSeconds: matches.workerSeconds(),
    }) + "\n",
  );
  return recorded(o, variant)!;
}

function pilotScope(reserved: boolean) {
  return plan.pilot.filter((o) => reserved || !o.reservedPilot);
}
function playDevelopment(o: Origin) {
  const b = execute(o, "B", "B");
  if (!b.data.ok || !b.data.result.winner) return;
  for (const [j, t] of (b.data.selection?.selected ?? []).entries())
    execute(o, `T${j + 1}`, "T", t);
}
const integrity =
  /g2:(unsafe|illegal|action_index|action_gap|fallback|replay|broken_hash|final_hash|score_witness|chosen_binding|target_input|prefix|split_input|ordered_offers|visible_evaluator|nonfree_difference|unexpected|artifact_)/u;
function row(o: Origin) {
  const b = recorded(o, "B");
  if (!b) return null;
  const targets =
    b.data.ok && b.data.result.winner ? (b.data.selection?.selected ?? []) : [];
  const ts = targets.map((_, j) => recorded(o, `T${j + 1}`));
  if (ts.some((t) => !t)) return null;
  const attempts = [b, ...ts.map((t) => t!)];
  const seconds = matches
    .attempts()
    .filter((r) => r.reservation.identity.origin === o.id)
    .reduce(
      (s, r) =>
        s +
        (r.result && r.result.status !== "interrupted"
          ? r.result.workerSeconds
          : r.reservation.limitSeconds),
      0,
    );
  let technicalBlocked = attempts.some(
      (t) => !t.data.ok || t.data.result.termination === "runtime_failure",
    ),
    integrityFailure = attempts.some(
      (t) => !t.data.ok && integrity.test(t.data.error.message),
    );
  const baseline = game(b),
    valid: { position: Target; g: G2Game; label: -1 | 0 | 1 }[] = [];
  const excluded: string[] = [];
  for (const [j, t] of ts.entries()) {
    if (!baseline || !t) continue;
    const g = game(t);
    if (!g) {
      excluded.push(t.data.ok ? "unavailable" : t.data.error.message);
      continue;
    }
    const target = targets[j]!;
    try {
      const p = compareG2(baseline, g, target);
      if (p.valid) valid.push({ position: target, g, label: p.label });
      else excluded.push(p.reason);
    } catch (error) {
      integrityFailure = true;
      technicalBlocked = true;
      excluded.push(error instanceof Error ? error.message : String(error));
    }
  }
  return {
    o,
    b,
    baseline,
    targets,
    valid,
    excluded,
    technicalBlocked,
    integrityFailure,
    seconds,
  };
}
function pilotReport() {
  const rows: PilotRow[] = [];
  for (const o of plan.pilot) {
    const r = row(o);
    if (!r) continue;
    rows.push({
      origin: o.id,
      group: o.alternatives === 2 ? 2 : 1,
      hasPair: r.valid.length > 0,
      informative: r.valid.some((x) => x.label !== 0),
      technicalBlocked: r.technicalBlocked,
      integrityFailure: r.integrityFailure,
      secondExecuted: r.valid.some((v) => v.position === r.targets[1]),
      noFreeAlternative: !!(
        r.b.data.ok &&
        r.b.data.result.winner &&
        !r.targets.length
      ),
      workerSeconds: r.seconds,
    });
  }
  return assessPilot(rows);
}
if (mode === "pilot") {
  const reserved = arg === "reserve";
  if (reserved)
    assert(
      pilotReport().n >= 80 && !pilotReport().integrity,
      "g2:reserve_gate",
    );
  const range = pilotScope(reserved);
  const block = arg2 ? Number(arg2) : null;
  assert(
    block === null || (Number.isInteger(block) && block >= 1 && block <= 6),
    "g2:invalid_block",
  );
  const take = arg3 ? Number(arg3) : undefined;
  assert(
    take === undefined || (Number.isInteger(take) && take > 0 && take <= 20),
    "g2:invalid_origin_prefix",
  );
  for (const o of range
    .filter((x) => block === null || x.block === block)
    .slice(0, take)) {
    playDevelopment(o);
    assert(!row(o)?.integrityFailure, "g2:pilot_integrity_stop");
  }
}
if (mode === "status" || mode === "pilot" || mode === "seal")
  console.log(
    JSON.stringify(
      {
        manifestSha256,
        pilot: pilotReport(),
        workerSeconds: matches.workerSeconds(),
      },
      null,
      2,
    ),
  );

if (mode === "recover") {
  // Explicit operator action after verifying no controller or worker is live.
  assert(
    arg === "confirmed-no-worker",
    "g2:recovery_requires_confirmed_worker_absence",
  );
  for (const r of matches.attempts())
    if (!r.result) matches.interrupt(r.reservation);
}
if (mode === "restore") {
  const all = matches.attempts();
  let replayed = 0;
  for (const r of all) {
    if (r.reservation.attempt !== 1 && r.result?.status === "interrupted")
      continue;
    if (!r.result || r.result.status === "interrupted") continue;
    const x = matches.load<Saved>(r.reservation.identity);
    assert(x, "g2:missing_restore_row");
    const g = game(x);
    if (g) {
      validateRestoredReplay(g);
      replayed++;
    }
  }
  const verification = {
    manifestSha256,
    replayed,
    attempts: all.length,
    pilot: pilotReport(),
    workerSeconds: matches.workerSeconds(),
  };
  if (arg === "stamp") write(join(root, "restore-verified.json"), verification);
  console.log(JSON.stringify(verification, null, 2));
}

const budgetPath = join(root, "approved-budget.json");
const fitPath = join(root, "internal-validation.json");
const controlPath = join(root, "zero-control.json");
const independentsPath = join(root, "independent-starts-frozen.json");
type Approved = Extract<ReturnType<typeof planG2Budget>, { status: "ready" }>;
const approved = () =>
  read<{ pilotPaths: 1 | 2; budget: Approved }>(budgetPath);
const knownModel = () => {
  const model = read<G2FrozenModel>(modelPath);
  assertG2Model(model, manifestSha256);
  return model;
};
if (mode === "book-diagnostics") {
  const file = arg;
  assert(file && isPathInPrivateRoot(file), "g2:diagnoses_must_be_private");
  const rows = read<
    Array<{
      origin: "diagnostic-123" | "diagnostic-136" | "diagnostic-231";
      lane: "A" | "B";
      seconds: number;
      status: "completed" | "timeout" | "technical-error";
      checksum: string;
    }>
  >(file);
  const design = new Map([
    ["diagnostic-123", "B"],
    ["diagnostic-136", "B"],
    ["diagnostic-231", "A"],
  ]);
  assert(rows.length === 3 && new Set(rows.map((r) => r.origin)).size === 3);
  for (const d of rows) {
    assert(
      design.get(d.origin) === d.lane &&
        Number.isFinite(d.seconds) &&
        d.seconds >= 0 &&
        d.seconds <= limitSeconds &&
        /^[a-f0-9]{64}$/.test(d.checksum),
    );
    const key = { origin: d.origin, variant: d.lane };
    if (!matches.load(key))
      matches.finish(matches.reserve(key, limitSeconds), {
        status: d.status,
        workerSeconds: d.seconds,
        data: {
          ok: false,
          error: {
            name: "HeldSeparateDiagnostic",
            message: "excluded_from_all_G2_data",
          },
          seconds: d.seconds,
          checksum: d.checksum,
        },
      });
  }
}
function isPathInPrivateRoot(p: string) {
  return (
    relative(root, resolve(p)).split(sep)[0] !== ".." &&
    realpathSync(p) === resolve(p)
  );
}
if (mode === "budget") {
  assert(!existsSync(budgetPath), "g2:budget_already_frozen");
  const gate = pilotReport();
  assert(gate.ready && gate.paths, "g2:pilot_gate");
  const verified = read<{
    manifestSha256: string;
    replayed: number;
    pilot: { n: number };
  }>(join(root, "restore-verified.json"));
  assert(
    verified.manifestSha256 === manifestSha256 &&
      verified.pilot.n === gate.n &&
      verified.replayed >= gate.valid,
    "g2:restore_gate",
  );
  const suite = plan.pilot.filter(
    (o) => o.alternatives === gate.paths && row(o) !== null,
  );
  const ledger = matches
    .attempts()
    .filter((r) => r.reservation.identity.origin.startsWith("g2-pilot-"));
  const budget = planG2Budget({
    spentWorkerSeconds: matches.workerSeconds(),
    pilotMainSeconds: suite.map((o) => row(o)!.seconds),
    pilotEvalGameSeconds: ledger.map((r) =>
      r.result && r.result.status !== "interrupted"
        ? r.result.workerSeconds
        : r.reservation.limitSeconds,
    ),
    controlWorkerSeconds: limitSeconds,
  });
  if (budget.status === "ready")
    write(budgetPath, { pilotPaths: gate.paths, budget });
  console.log(JSON.stringify({ gate, budget }, null, 2));
}
if (mode === "training") {
  const { pilotPaths, budget } = approved();
  const starts = plan.training[pilotPaths === 1 ? "one" : "two"].slice(
      0,
      budget.mainStarts,
    ),
    round = Number(arg),
    block = arg2 ? Number(arg2) : undefined;
  assert(
    Number.isInteger(round) && round >= 1 && round <= budget.mainRounds,
    "g2:training_round",
  );
  assert(block === undefined || Number.isInteger(block), "g2:training_block");
  assert(
    starts.filter((o) => o.round! < round).every((o) => row(o) !== null),
    "g2:finish_previous_round",
  );
  for (const o of starts.filter(
    (o) => o.round === round && (block === undefined || o.block === block),
  ))
    playDevelopment(o);
  const finished = starts
    .map(row)
    .filter((r): r is NonNullable<typeof r> => r !== null);
  console.log(
    JSON.stringify(
      {
        scheduled: budget.mainStarts,
        finished: finished.length,
        paired: finished.filter((r) => r.valid.length).length,
        informative: finished.filter((r) => r.valid.some((p) => p.label !== 0))
          .length,
        integrity: finished.filter((r) => r.integrityFailure).length,
        workerSeconds: matches.workerSeconds(),
      },
      null,
      2,
    ),
  );
}
if (mode === "fit") {
  assert(!existsSync(fitPath) && !existsSync(modelPath), "g2:already_fit");
  const { pilotPaths, budget } = approved();
  const starts = plan.training[pilotPaths === 1 ? "one" : "two"].slice(
    0,
    budget.mainStarts,
  );
  const rows = starts.map(row);
  assert(
    rows.every(
      (r): r is NonNullable<typeof r> => r !== null && !r.integrityFailure,
    ),
    "g2:training_incomplete_or_invalid",
  );
  const origins: G2Origin[] = rows.flatMap((r) => {
    const ref = r.baseline;
    if (!ref?.result.winner || !r.valid.length) return [];
    const { index, baseline } = r.valid[0]!.position,
      c = ref.calls[index]!;
    const win = new Map(
      r.valid.map((t) => [t.position.alternative, t.g.result.winner]),
    );
    win.set(baseline, ref.result.winner);
    return [
      {
        phase: "training",
        id: r.o.id,
        corpFamily: r.o.corpFamily,
        runnerFamily: r.o.runnerFamily,
        referenceIndex: baseline,
        offers: c.vectors.map((vector, i) => ({
          referenceScore: c.scores[i]!,
          vector,
          winner: win.get(i) ?? null,
        })),
      },
    ];
  });
  const result = fitG2(origins, { manifestSha256 });
  write(join(root, "training-feature-rows.json"), g2TrainingRows(origins));
  write(fitPath, result);
  if (result.model) write(modelPath, result.model);
  console.log(
    JSON.stringify(
      { status: result.status, coverage: result.coverage, model: result.model },
      null,
      2,
    ),
  );
}
if (mode === "control") {
  assert(!existsSync(controlPath), "g2:control_already_run");
  const model = knownModel();
  // Deterministically first complete nominal B, without selecting on its outcome.
  const origin = pilotScope(false).find((o) => recorded(o, "B")?.data.ok);
  assert(origin, "g2:missing_control_origin");
  const a = recorded(origin, "B")!,
    b = execute(origin, "C0", "C0", undefined, model);
  const x = game(a),
    y = game(b);
  assert(x && y, "g2:control_failed");
  const proof = compareG2(x, y);
  assert.equal(proof.split, null, "g2:control_different_action");
  write(controlPath, {
    ok: true,
    manifestSha256,
    modelSha256: model.sha256,
    origin: origin.id,
    proof,
  });
}
if (mode === "external") {
  const model = knownModel();
  const { budget } = approved();
  const control = read<{ ok: boolean; modelSha256: string }>(controlPath);
  assert(
    control.ok && control.modelSha256 === model.sha256,
    "g2:zero_control_gate",
  );
  const source = read<ReturnType<typeof fitG2>>(fitPath);
  const keyPath = arg;
  const block = arg2 ? Number(arg2) : null;
  assert(block === null || Number.isInteger(block), "g2:external_block");
  let origins: Origin[];
  if (existsSync(independentsPath)) origins = read(independentsPath);
  else {
    assert(
      keyPath && isAbsolutePrivateKey(keyPath),
      "g2:external_vault_key_required",
    );
    const { id: designId, key } = read<{ id: string; key: string }>(keyPath);
    assert.equal(designId, id);
    const bytes = readFileSync(modelPath);
    const frozen: FrozenSelection = {
      schema: "corp-g2-frozen-evaluation-v1",
      designId,
      sealSha256: seal.sealSha256,
      modelSha256: digest(bytes),
      starts: budget.evalStarts,
      informativeOrigins: source.coverage.informative,
      corpGains: source.coverage.positive,
      corpLosses: source.coverage.negative,
    };
    write(join(root, "external-admission.json"), frozen);
    origins = openExternalStarts(seal, frozen, bytes, key);
    write(independentsPath, origins);
  }
  assert.equal(origins.length, budget.evalStarts);
  for (const o of origins.filter((o) => block === null || o.block === block)) {
    execute(o, "A", "A");
    execute(o, "B", "B");
    execute(o, "C", "C", undefined, model);
  }
}
function isAbsolutePrivateKey(p: string) {
  return (
    !isPathInPrivateRoot(p) &&
    relative(repo, resolve(p)).startsWith(".." + sep) &&
    realpathSync(p) === resolve(p) &&
    (lstatSync(p).mode & 0o077) === 0
  );
}
if (mode === "compare") {
  knownModel();
  const rows: G2EvaluationRow[] = read<Origin[]>(independentsPath).map((o) => {
    const lanes = {} as G2EvaluationRow["lanes"],
      available: Partial<Record<G2Lane, G2Game>> = {};
    for (const lane of ["A", "B", "C"] as const) {
      const record = recorded(o, lane);
      if (!record) {
        lanes[lane] = { status: "missing" };
        continue;
      }
      const g = game(record);
      if (g?.result.winner) {
        lanes[lane] = {
          status: "valid",
          winner: g.result.winner,
          workerSeconds: record.workerSeconds,
        };
        available[lane] = g;
      } else
        lanes[lane] = {
          status: record.status === "timeout" ? "timeout" : "invalid",
          workerSeconds: record.workerSeconds,
          reason: g?.result.termination ?? "technical",
        };
    }
    const comparable = {} as G2EvaluationRow["comparable"];
    let interventions = 0,
      opportunities = 0;
    const addedDecisionMs: number[] = [];
    for (const [key, a, b] of [
      ["AB", "A", "B"],
      ["BC", "B", "C"],
      ["AC", "A", "C"],
    ] as const) {
      const x = available[a],
        y = available[b];
      if (!x || !y) continue;
      try {
        const proof = compareG2(x, y);
        comparable[key] = proof.valid;
        if (a === "B" && b === "C" && proof.valid) {
          const end = proof.split ?? x.actions.length - 1;
          opportunities = Object.values(y.calls).filter((c) =>
            c.vectors.every((v) => v !== null),
          ).length;
          interventions = Number(proof.split !== null);
          for (let i = 0; i <= end; i++) {
            const l = x.calls[i],
              r = y.calls[i];
            if (l && r) addedDecisionMs.push(r.elapsedMs - l.elapsedMs);
          }
        }
      } catch {
        comparable[key] = false;
      }
    }
    return {
      originId: o.id,
      corpFamily: o.corpFamily,
      runnerFamily: o.runnerFamily,
      corpKnown: o.stratum === "known-known" || o.stratum === "known-new",
      runnerKnown: o.stratum === "known-known" || o.stratum === "new-known",
      lanes,
      comparable,
      modelOpportunities: opportunities,
      modelInterventions: interventions,
      addedDecisionMs,
    };
  });
  // An automatic aggregate does not certify absence of critical regression.
  console.log(JSON.stringify(aggregateG2Evaluation(rows), null, 2));
}
