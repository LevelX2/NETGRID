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
  renameSync,
  unlinkSync,
  openSync,
  fsyncSync,
  closeSync,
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
  developmentStarts,
  familySimilarity,
  type Origin,
  type Scopes,
} from "./corp-g2-design.mts";
import { prepare, hash } from "./corp-paired-decks.mts";
import {
  openG2Store,
  assessPilot,
  type PilotRow,
  type AttemptResult,
} from "./corp-g2-storage.mts";
import {
  resolveStandardDeckGuide,
  type StandardDeckGuideManifest,
} from "../packages/decks/src/index.ts";
import {
  checkPermitHead,
  checkPermitIndex,
  checkHash,
} from "./corp-g2-fortwahl-gate.mts";
const repo = fileURLToPath(new URL("../", import.meta.url)).replace(
  /[/\\]$/u,
  "",
);
const base = "3c8970b2f5331ce51f7b590232f9f694796b2194";
const release = "3073d0943c4fe9cb2040f7684534e36641b5bd70";
const id = "g2-3c8970b2f5-fortwahl-v1";
const limitSeconds = 420,
  heapMiB = 460,
  workerBudgetSeconds = 360000;
const dataBranch = "codex/corp-training-g2-3c8970b2f5-fortwahl-v1";
const [mode, dir, arg, arg2] = process.argv.slice(2);
assert(
  dir &&
    mode &&
    ["verify", "init", "run", "status", "restore", "recover"].includes(mode),
  "fortwahl:usage",
);
const root = resolve(dir);
assert(
  relative(repo, root).startsWith(".." + sep) && realpathSync(root) === root,
  "fortwahl:private_output",
);
assert(
  lstatSync(root).isDirectory() && (lstatSync(root).mode & 0o077) === 0,
  "fortwahl:private_permissions",
);
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const digest = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
function write(path: string, data: unknown) {
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", {
    flag: "wx",
    flush: true,
    mode: 0o600,
  });
  const d = openSync(root, "r");
  try {
    fsyncSync(d);
  } finally {
    closeSync(d);
  }
}
const read = <T,>(path: string): T =>
  JSON.parse(readFileSync(path, "utf8")) as T;
const lock = join(repo, "pnpm-lock.yaml");
const releaseDir = join(repo, ".dot/001");
const planBytes = readFileSync(join(releaseDir, "01-Pilotplan.json"));
checkHash(
  digest(planBytes),
  "f8052b2eadd6470f2fb9de7b17849399b5722b76a131d1563cee66e25adcddfc",
  "plan_file_hash",
);
const expectedTrees = {
  packages: "320a951a10402dcf9fc6c27a9e078c00e2b3c4b7",
  data: "e9816aaf732361e2396ce09a24c1a13b9132803e",
  "pnpm-lock.yaml": "531aeed188161b16e954e69622c447137f86ea4e",
};
assert.equal(
  git("rev-parse", base + "^{tree}"),
  "dd082bae3c8356ad7fc2e8c6dae10942a5fd228a",
);
assert.equal(
  git("rev-parse", base + ":scripts"),
  "f31b512dbc76b0711cccb430e0aafff0d3f4e804",
);
for (const [p, sha] of Object.entries(expectedTrees))
  for (const commit of [base, "HEAD"])
    assert.equal(
      git("rev-parse", commit + ":" + p),
      sha,
      "fortwahl:product_tree",
    );
assert.equal(
  git(
    "status",
    "--porcelain",
    "--",
    "packages",
    "data",
    "pnpm-lock.yaml",
    ".dot/001",
  ),
  "",
  "fortwahl:dirty_product",
);
assert.equal(
  git("diff", "--name-only", release, "HEAD", "--", ".dot/001"),
  "",
  "fortwahl:release_changed",
);
assert.equal(process.version, "v24.24.0", "fortwahl:node");
assert.equal(process.env.TZ, "UTC", "fortwahl:timezone");
const pnpm = execFileSync("corepack", ["pnpm", "--version"], {
  cwd: repo,
  encoding: "utf8",
}).trim();
assert.equal(pnpm, "10.33.2", "fortwahl:pnpm");
const Auftrag = readFileSync(join(releaseDir, "Auftrag.md"), "utf8");
checkHash(
  digest(Auftrag),
  "6e9556f970f5f3360cf1956464bf6c15813d9bf5243855806458d9cc23fbbc81",
  "invitation_hash",
);
const couples = [...Auftrag.matchAll(/^([a-z0-9-]+) (standard_[a-z0-9_]+)$/gm)];
assert.equal(couples.length, 22, "fortwahl:released_families");
const guides = read<StandardDeckGuideManifest>(
  join(repo, "data/decks/standard-deck-guides-2.0.0.json"),
);
const groups = (side: "corp" | "runner", start: number, end: number) =>
  couples.slice(start, end).map((m) => {
    const family = m[1]!,
      deckId = m[2]!;
    const d = prepare(deckId);
    assert.equal(d.side, side, "fortwahl:deck_side");
    const g = resolveStandardDeckGuide({
      deck: {
        standardDeckId: deckId,
        version: d.version,
        name: d.snapshot.name,
        side,
        identityCardId: d.identityCardId,
        cards: d.cards,
      },
      manifest: guides,
    });
    assert(
      g.status === "available" && g.guide,
      "fortwahl:guide_binding:" + deckId,
    );
    const guide = g.guide;
    const keyCardIds = guide.contentByLocale.en.keyCards.map((k) => k.cardId);
    assert(
      keyCardIds.every((id) => d.cards.some((c) => c.cardId === id)),
      "fortwahl:guide_key_card",
    );
    return {
      family,
      deckId,
      version: d.version,
      contentHash: d.contentHash,
      nativeDeckHash: d.snapshot.deckHash,
      side,
      cards: d.cards,
      guideHash: guide.sourceAnalysisHash,
      strategyIds: [
        ...guide.analysis.primaryStrategyIds,
        ...guide.analysis.secondaryStrategyIds,
      ],
      keyCardIds,
    };
  });
const development = {
  corp: groups("corp", 0, 12),
  runner: groups("runner", 12, 22),
};
for (const g of Object.values(development)) {
  assert.equal(
    new Set(g.map((x) => x.family)).size,
    g.length,
    "fortwahl:duplicate_family",
  );
  assert.equal(
    new Set(g.map((x) => x.deckId)).size,
    g.length,
    "fortwahl:duplicate_deck",
  );
  assert.equal(
    new Set(g.map((x) => x.contentHash)).size,
    g.length,
    "fortwahl:duplicate_contents",
  );
  for (const [i, x] of g.entries())
    for (const y of g.slice(i + 1))
      assert(!familySimilarity(x, y).near, "fortwahl:card_overlap");
}
const plan = {
  id,
  base,
  development: Object.fromEntries(
    Object.entries(development).map(([k, rs]) => [
      k,
      rs.map(({ family, deckId, version, contentHash, nativeDeckHash }) => ({
        family,
        deckId,
        version,
        contentHash,
        nativeDeckHash,
      })),
    ]),
  ),
  pilot: developmentStarts(
    { development, externalNew: { corp: [], runner: [] } } satisfies Scopes,
    id,
  ).pilot.filter((o) => !o.reservedPilot),
};
assert.equal(plan.pilot.length, 80);
checkHash(
  hash(plan),
  "d0ef959509138089e42c9926d0a880ca817a8e6a8becfbf1189a9bc2da8baa32",
  "plan_hash",
);
checkHash(
  hash(plan.pilot),
  "462763594267de49fbbba77881ed61d7b320f9ff4267582972861ef81cb392a0",
  "pilot_hash",
);
assert.equal(
  JSON.stringify(plan, null, 2) + "\n",
  planBytes.toString("utf8"),
  "fortwahl:plan_reconstruction",
);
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
  "corp-g2-fortwahl.mts",
  "corp-g2-fortwahl-gate.mts",
  "corp-g2-fortwahl-export.py",
];
const scriptHashes = Object.fromEntries(
  publicInputs.map((n) => [n, digest(readFileSync(join(repo, "scripts", n)))]),
);
if (mode !== "verify")
  assert.equal(
    git(
      "status",
      "--porcelain",
      "--",
      ...publicInputs.map((n) => "scripts/" + n),
    ),
    "",
    "fortwahl:dirty_definitions",
  );
const binding = {
  schema: "netgrid-corp-g2-fortwahl-pilot-v1",
  id,
  base,
  release,
  productTrees: expectedTrees,
  scriptHashes,
  node: process.version,
  pnpm,
  lockfileSha256: digest(readFileSync(lock)),
  planFileSha256: digest(planBytes),
  planSha256: hash(plan),
  pilotSha256: hash(plan.pilot),
  reference: G2_REFERENCE,
  format: "unlimited",
  difficulty: "hard",
  agendaPointsToWin: 7,
  algorithm: "single-free-window-stratified-rank-v1",
  limits: { workerBudgetSeconds, limitSeconds, heapMiB, maxActions: 600 },
  thresholds: {
    total: 80,
    perArm: 40,
    minValid: 56,
    minInformative: 8,
    minPerHour: 2,
    maxTechnical: 4,
    minSecondFraction: 0.4,
    minSecondRelativeGain: 0.15,
  },
};
const definitionSha256 = hash(binding),
  manifestPath = join(root, "pilot-manifest.json"),
  localPlan = join(root, "pilot-plan.json");
if (mode === "verify") {
  console.log(
    JSON.stringify(
      {
        binding,
        familySimilarity:
          "card-count overlap and pinned public roles/key-card guidance",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}
if (mode === "init") {
  const controllerCommit = git("rev-parse", "HEAD");
  assert.match(arg ?? "", /^[a-f0-9]{40}$/);
  assert.equal(controllerCommit, arg, "fortwahl:init_commit");
  write(manifestPath, { binding, controllerCommit });
  write(localPlan, plan);
}
const manifest = read<{ binding: typeof binding; controllerCommit: string }>(
  manifestPath,
);
checkHash(hash(manifest.binding), hash(binding), "definition_changed");
assert.deepEqual(manifest.binding, binding, "fortwahl:definition_changed");
assert.equal(hash(read(localPlan)), hash(plan), "fortwahl:local_plan_changed");
git("merge-base", "--is-ancestor", manifest.controllerCommit, "HEAD");
const manifestSha256 = digest(readFileSync(manifestPath));
if (mode !== "init")
  assert(
    existsSync(join(root, "checkpoints", "experiment.json")),
    "fortwahl:unrestored_store",
  );
const matches = openG2Store(
  join(root, "checkpoints"),
  repo,
  { manifestSha256, id },
  { workerBudgetSeconds },
);
const artefacts = join(root, "played");
mkdirSync(artefacts, { recursive: true, mode: 0o700 });
assert(
  realpathSync(artefacts) === artefacts &&
    (lstatSync(artefacts).mode & 0o077) === 0,
  "fortwahl:artifact_directory",
);
const build = () => {
  const bundleDir = join(root, "compiled-" + definitionSha256.slice(0, 12));
  mkdirSync(bundleDir, { recursive: true, mode: 0o700 });
  const file = join(bundleDir, "worker.cjs");
  if (!existsSync(file)) {
    const temporary = file + ".tmp-" + process.pid;
    buildSync({
      entryPoints: [join(repo, "scripts/corp-g2-worker.mts")],
      bundle: true,
      platform: "node",
      format: "cjs",
      outfile: temporary,
      logLevel: "silent",
    });
    renameSync(temporary, file);
  }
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
  assert.deepEqual(
    g.start,
    plan.pilot.find((o) => o.id === result.identity.origin),
    "fortwahl:artifact_plan",
  );
  assert.equal(
    g.lane,
    result.identity.variant === "B" ? "B" : "T",
    "fortwahl:artifact_lane",
  );
  for (const side of ["corp", "runner"] as const)
    assert.equal(
      g.deckHashes[side],
      development[side].find((x) => x.deckId === g.start[side])?.nativeDeckHash,
      "fortwahl:artifact_deck",
    );
  return g;
}
function recorded(o: Origin, v: string) {
  return matches.load<Saved>({ origin: o.id, variant: v });
}
function execute(o: Origin, variant: string, lane: "B" | "T", target?: Target) {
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
  if (
    result.ok &&
    (result.result.termination === "runtime_failure" ||
      result.result.errors.length ||
      result.result.runtimeFailures?.length)
  ) {
    const failed = result.result;
    if (existsSync(output)) unlinkSync(output);
    const code = failed.runtimeFailures?.[0]?.code;
    const allowed = [
      "window_origin_missing",
      "missing_plan_module_coverage",
      "unclassified_runtime_failure",
    ];
    result = {
      ok: false,
      seconds: elapsed,
      error: {
        name: "NativeRuntimeFailure",
        message:
          code && allowed.includes(code) ? code : "native_runtime_failure",
      },
    };
  }
  if (!result.ok && result.error.name !== "NativeRuntimeFailure") {
    if (existsSync(output)) unlinkSync(output);
    const m = result.error.message;
    const integrity =
      /^g2:(unsafe|illegal|action_index|action_gap|fallback|replay|broken_hash|final_hash|score_witness|chosen_binding|target_input|prefix|split_input|ordered_offers|visible_evaluator|nonfree_difference|unexpected|artifact_)/u.test(
        m,
      );
    result = {
      ok: false,
      seconds: elapsed,
      error: {
        name: "WorkerFailure",
        message: integrity ? "g2:replay_integrity" : "worker_failed",
      },
    };
  }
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
function playDevelopment(o: Origin) {
  const b = execute(o, "B", "B");
  assert(
    b.data.ok || !integrity.test(b.data.error.message),
    "fortwahl:integrity_halt",
  );
  if (!b.data.ok || !b.data.result.winner) return;
  for (const [j, t] of (b.data.selection?.selected ?? []).entries()) {
    const r = execute(o, `T${j + 1}`, "T", t);
    assert(
      r.data.ok || !integrity.test(r.data.error.message),
      "fortwahl:integrity_halt",
    );
    if (r.data.ok) {
      const parent = game(b),
        next = game(r);
      assert(parent && next, "fortwahl:missing_counter_artifact");
      compareG2(parent, next, t);
    }
  }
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
const origins = new Map(plan.pilot.map((o) => [o.id, o]));
function attemptsChecked() {
  const all = matches.attempts();
  for (const a of all) {
    const ident = a.reservation.identity,
      o = origins.get(ident.origin);
    assert(
      o &&
        ["B", "T1", ...(o.alternatives === 2 ? ["T2"] : [])].includes(
          ident.variant,
        ),
      "fortwahl:attempt_outside_pilot",
    );
    if (ident.variant !== "B") {
      const b = recorded(o, "B");
      const rank = Number(ident.variant.slice(1));
      assert(
        b?.data.ok && b.data.selection?.selected[rank - 1],
        "fortwahl:unbound_counter",
      );
    }
  }
  return all;
}
function completedPrefix() {
  let n = 0;
  let gap = false;
  for (const o of plan.pilot) {
    const r = row(o);
    if (!r) {
      gap = true;
      continue;
    }
    assert(!gap, "fortwahl:out_of_order");
    assert(!r.integrityFailure, "fortwahl:integrity_halt");
    n++;
  }
  return n;
}
let replayed = 0;
if (mode === "restore")
  for (const a of attemptsChecked()) {
    if (!a.result || a.result.status === "interrupted") continue;
    const r = matches.load<Saved>(a.reservation.identity);
    assert(r, "fortwahl:missing_payload");
    const g = game(r);
    if (g) {
      validateRestoredReplay(g);
      replayed++;
    }
  }
if (mode === "recover") {
  assert.equal(arg, "confirmed-no-worker", "fortwahl:recovery_confirmation");
  for (const a of attemptsChecked())
    if (!a.result) matches.interrupt(a.reservation);
}
if (mode === "run") {
  const all = attemptsChecked();
  assert(
    all.every((x) => x.result),
    "fortwahl:interrupted_worker_requires_recover",
  );
  const remote = git(
    "ls-remote",
    "--heads",
    "origin",
    "refs/heads/" + dataBranch,
  ).split(/\s+/)[0];
  checkPermitHead(arg, remote);
  const index = JSON.parse(
    git("show", arg + ":training/corp/" + id + "/index.json"),
  );
  const start = completedPrefix();
  const limit = Number(arg2);
  checkPermitIndex({
    index,
    expected: {
      id,
      manifestSha256,
      controllerCommit: manifest.controllerCommit,
    },
    completed: start,
    limit,
  });
  for (const o of plan.pilot.slice(start, limit)) {
    playDevelopment(o);
    assert(!row(o)?.integrityFailure, "fortwahl:integrity_halt");
  }
}
const all = attemptsChecked();
const report = pilotReport();
console.log(
  JSON.stringify(
    {
      id,
      manifestSha256,
      controllerCommit: manifest.controllerCommit,
      completedOrigins: completedPrefix(),
      replayed,
      attempts: all.length,
      workerSeconds: matches.workerSeconds(),
      nextOrigin: plan.pilot[report.n]?.id ?? null,
      pilot: report,
    },
    null,
    2,
  ),
);
