import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { design, hash } from "./corp-paired-decks.mts";
import { featureNames } from "./corp-paired-model.mts";
import { proveEvaluation } from "./corp-paired-evaluation-v2-native.mts";
const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [mode, dir, group] = process.argv.slice(2);
assert(
  dir && ["run", "report"].includes(mode ?? ""),
  "usage: {run|report} /absolute/private/output [AB|C]",
);
const root = resolve(dir);
assert(
  relative(repo, root).startsWith(
    ".." + (process.platform === "win32" ? "\\" : "/"),
  ),
  "output must stay outside repository",
);
assert.equal(process.version, "v24.24.0");
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const config = design();
const plan = read(
  join(repo, "docs/runbooks/corp-paired-training-manifest.json"),
);
const model = read(
  join(repo, "docs/runbooks/corp-paired-training-models.json"),
);
const designHash = hash(config);
assert.equal(
  designHash,
  "60865cd9a50bed74246f8650f1a0352740f67ecab535171c2c5f3f97fe7fcd14",
);
assert.equal(plan.designDigest, designHash);
const originalBinding = {
  version: { source: plan.codeContent, node: plan.node, pnpm: plan.pnpm },
  designHash,
  features: featureNames,
};
assert.equal(
  hash([
    originalBinding,
    { ...config, codeCommit: "b62076f6e0c90fbfef428af3f2a7e87140415ee7" },
  ]),
  plan.manifestChecksum,
  "historical manifest seal",
);
assert.deepEqual(model.binding, { ...originalBinding, kind: "trained-models" });
assert.equal(hash([model.binding, model.data]), model.checksum, "model seal");
assert.equal(
  hash(model.data.models),
  "b5d03900b4073f64d3661fab5d8d78df69568e3a673820f5ba527a88161d2b0d",
);
assert.equal(model.binding.designHash, hash(config));
assert.deepEqual(model.data.featureNames, featureNames);
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const immutable = [
  "packages",
  "data",
  "pnpm-lock.yaml",
  "scripts/corp-paired-decks.mts",
  "scripts/corp-paired-model.mts",
];
assert.equal(
  git("ls-tree", "HEAD", ...immutable),
  git("ls-tree", "390ca4fbc7feafe06280f2d1019efd8b250b323d", ...immutable),
);
assert(!git("status", "--porcelain", "--", ...immutable));
const sources = ["native", "worker"]
  .map((x) => `scripts/corp-paired-evaluation-v2-${x}.mts`)
  .concat("scripts/corp-paired-evaluation-v2.mts");
const limitMs = 420_000; // Frozen prospectively, PER GAME rather than per three-game start.
const workerHeapMiB = 400;
const binding = {
  version: 2,
  source: hash(sources.map((p) => readFileSync(join(repo, p), "utf8"))),
  design: hash(config),
  models: model.checksum,
  node: process.version,
  limitMs,
  workerHeapMiB,
  parallelism: 1,
};
const starts = config.starts.filter(
  (s) => s.phase === "known" || s.phase === "heldout",
);
const methods = ["A", "B", "C"] as const;
type Method = (typeof methods)[number];
mkdirSync(root, { recursive: true, mode: 0o700 });
function seal(file: string, data: unknown) {
  const d = mkdtempSync(join(root, ".pending-"));
  try {
    const p = join(d, "row");
    writeFileSync(
      p,
      JSON.stringify({ binding, data, checksum: hash([binding, data]) }) + "\n",
      { flag: "wx", flush: true, mode: 0o600 },
    );
    linkSync(p, file);
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
}
function verify(file: string) {
  const r = read(file);
  assert.deepEqual(r.binding, binding, "incompatible checkpoint");
  assert.equal(hash([r.binding, r.data]), r.checksum, "corrupt checkpoint");
  return r.data;
}
const lock = join(root, "experiment.json");
if (!existsSync(lock)) seal(lock, { starts: starts.map((s) => s.id), methods });
verify(lock);
const path = (id: string, m: Method) => join(root, `${id}-${m}.json`);
function load(id: string, m: Method) {
  const f = path(id, m);
  if (!existsSync(f)) return null;
  const r = verify(f);
  assert.equal(r.id, id);
  assert.equal(r.method, m);
  return r;
}
if (mode === "run") {
  assert(group === "AB" || group === "C");
  if (group === "C")
    assert(
      starts.every((s) => load(s.id, "A") && load(s.id, "B")),
      "finish all AB attempts first",
    );
  const code = buildSync({
    entryPoints: [join(repo, sources[1]!)],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
    logLevel: "silent",
  }).outputFiles[0]!.contents;
  const bundleDir = mkdtempSync(join(root, ".worker-"));
  try {
    const worker = join(bundleDir, "worker.cjs");
    writeFileSync(worker, code, { mode: 0o600 });
    const stages: Method[] = group === "AB" ? ["A", "B"] : ["C"];
    for (const s of starts)
      for (const m of stages) {
        if (load(s.id, m)) {
          console.log(s.id, m, "verified existing seal");
          continue;
        }
        const started = performance.now();
        const p = spawnSync(
          process.execPath,
          [
            `--max-old-space-size=${workerHeapMiB}`,
            worker,
            JSON.stringify({
              start: s,
              model:
                m === "B"
                  ? model.data.models.linear
                  : m === "C"
                    ? model.data.models.neural
                    : undefined,
            }),
          ],
          {
            cwd: repo,
            timeout: limitMs,
            killSignal: "SIGKILL",
            maxBuffer: 24 * 1024 * 1024,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "inherit"],
            env: { ...process.env, NODE_OPTIONS: "--max-semi-space-size=4" },
          },
        );
        let result;
        if (p.error || p.status !== 0)
          result = {
            status: "worker-blocked",
            reason:
              (p.error as NodeJS.ErrnoException | undefined)?.code ??
              p.signal ??
              p.status,
            elapsedMs: performance.now() - started,
          };
        else {
          try {
            result = JSON.parse(p.stdout);
          } catch {
            result = {
              status: "worker-blocked",
              reason: "invalid output",
              elapsedMs: performance.now() - started,
            };
          }
        }
        seal(path(s.id, m), { ...result, id: s.id, method: m });
        console.log(s.id, m, result.status, Math.round(result.elapsedMs));
      }
  } finally {
    rmSync(bundleDir, { recursive: true, force: true });
  }
} else {
  const rows = starts.map((s) => {
    const a = load(s.id, "A"),
      b = load(s.id, "B"),
      c = load(s.id, "C");
    const summarize = (r: any) =>
      r?.status === "complete"
        ? {
            status: r.status,
            ...r.evidence.summary,
            elapsedMs: r.elapsedMs,
            userCPU: r.usage.userCPUTime,
            systemCPU: r.usage.systemCPUTime,
            maxRSS: r.usage.maxRSS,
            missingFollowUp: r.evidence.missingFollowUp,
          }
        : r;
    const pair = (x: any) => {
      if (a?.status !== "complete" || x?.status !== "complete") return null;
      try {
        return { valid: true, ...proveEvaluation(a.evidence, x.evidence) };
      } catch (e) {
        return { valid: false, reason: (e as Error).message.split("\n")[0] };
      }
    };
    return {
      start: s.id,
      group: s.corpGroup,
      phase: s.phase,
      A: summarize(a),
      B: summarize(b),
      C: summarize(c),
      AB: pair(b),
      AC: pair(c),
    };
  });
  // This working report stays private (per-start data and illustrative decisions).
  console.log(JSON.stringify({ binding, rows }, null, 2));
}
