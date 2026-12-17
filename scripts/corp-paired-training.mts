import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { execFileSync, spawnSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  linkSync,
  mkdtempSync,
  rmSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { resolve, join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { design, hash, timeoutMs, type Start } from "./corp-paired-decks.mts";
import {
  train,
  validation,
  featureNames,
  type Model,
} from "./corp-paired-model.mts";
import type { runStart } from "./corp-paired-native.mts";

type Result = ReturnType<typeof runStart>;
type Models = { linear: Model; neural: Model };
type Measured = {
  result: Result;
  maxRssKiB: number;
  elapsedSeconds: number;
  outcomeHash: string;
};
const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scripts = ["decks", "model", "native", "training", "worker"].map(
  (s) => `scripts/corp-paired-${s}.mts`,
);
const dirArg = process.argv[3];
const root = resolve(dirArg ?? "/tmp/netgrid-corp-paired-private");
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const read = <T,>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const encode = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
function atomic(file: string, value: unknown) {
  // A hard link publishes a fully written file, but cannot overwrite a
  // completed row from a concurrent/resumed writer. Interrupted staging files
  // are inert and never consumed or published.
  const temp = mkdtempSync(join(dirname(file), ".pending-"));
  try {
    const path = join(temp, "record");
    writeFileSync(path, encode(value), {
      mode: 0o600,
      flag: "wx",
      flush: true,
    });
    linkSync(path, file);
  } finally {
    rmSync(temp, { recursive: true });
  }
}
function verify<T>(file: string, binding: unknown): T {
  const row = read<{ binding: unknown; data: T; checksum: string }>(file);
  assert.equal(
    hash(row.binding),
    hash(binding),
    `checkpoint:incompatible:${file}`,
  );
  assert.equal(
    row.checksum,
    hash([row.binding, row.data]),
    `checkpoint:corrupt:${file}`,
  );
  return row.data;
}
function save(file: string, binding: unknown, data: unknown) {
  atomic(file, { binding, data, checksum: hash([binding, data]) });
}
function repoCompatible() {
  const rel = relative(repo, root);
  assert(
    rel === ".." || rel.startsWith("../") || rel.startsWith("..\\"),
    "private checkpoints must stay outside the checkout",
  );
  assert(/^v24\./.test(process.version), "requires Node 24");
  // These are also checked in HEAD, not just compared against the ambient
  // worktree. Only the exact setup and the experiment code can enter a run.
  assert(
    !git(
      "status",
      "--porcelain",
      "--",
      "packages",
      "data",
      "pnpm-lock.yaml",
      ...scripts,
    ),
    "checkpoint:commit_the_runtime_and_experiment_first",
  );
  const baseEntries = git(
    "ls-tree",
    design().base,
    "packages",
    "data",
    "pnpm-lock.yaml",
  );
  assert.equal(
    git("ls-tree", "HEAD", "packages", "data", "pnpm-lock.yaml"),
    baseEntries,
    "checkpoint:runtime_differs_from_base",
  );
  const source = hash([
    baseEntries,
    ...scripts.map((p) => readFileSync(join(repo, p), "utf8")),
  ]);
  return { source, node: process.version, pnpm: "10.33.2" };
}
{
  const command = process.argv[2];
  assert(
    [
      "freeze",
      "pilot",
      "repeat",
      "training",
      "fit",
      "evaluate",
      "report",
    ].includes(command ?? ""),
    "usage: node --import tsx scripts/corp-paired-training.mts {freeze|pilot|repeat|training|fit|evaluate|report} /absolute/private/output [block]",
  );
  const config = design(),
    version = repoCompatible(),
    designHash = hash(config);
  const binding = { version, designHash, features: featureNames };
  const manifest = join(root, "manifest.json");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  if (command === "freeze") {
    if (!existsSync(manifest))
      save(manifest, binding, {
        ...config,
        codeCommit: git("rev-parse", "HEAD"),
      });
    else verify(manifest, binding);
    console.log(`Frozen 8/200/40 start design: ${designHash}`);
  } else {
    verify(manifest, binding);
    const modelPath = join(root, "models.json");
    const modelBinding = { ...binding, kind: "trained-models" };
    const fitted = () => verify<{ models: Models }>(modelPath, modelBinding);
    const row = (s: Start) => join(root, `${s.id}.json`);
    const blockKey = (s: Start) =>
      hash(
        config.starts.filter((t) => t.phase === s.phase && t.block === s.block),
      );
    const key = (start: Start, models?: Models) => ({
      ...binding,
      start,
      block: blockKey(start),
      modelsHash: models ? hash(models) : null,
    });
    const workerDir = join(root, "workers");
    mkdirSync(workerDir, { recursive: true, mode: 0o700 });
    const worker = join(workerDir, `${version.source}.mjs`);
    const invoke = (start: Start, models?: Models): Measured => {
      if (!existsSync(worker)) {
        const bundle = buildSync({
          absWorkingDir: repo,
          entryPoints: ["scripts/corp-paired-worker.mts"],
          bundle: true,
          platform: "node",
          target: "node24",
          format: "esm",
          minify: true,
          write: false,
        }).outputFiles[0];
        assert(bundle, "worker:missing_bundle");
        // Publishing via a hard link also protects against a half-written bundle.
        const staging = mkdtempSync(join(workerDir, ".bundle-"));
        try {
          const sourceFile = join(staging, "worker.mjs");
          writeFileSync(sourceFile, bundle.contents, {
            flag: "wx",
            mode: 0o600,
            flush: true,
          });
          linkSync(sourceFile, worker);
        } finally {
          rmSync(staging, { recursive: true });
        }
      }
      const child = spawnSync(
        process.execPath,
        ["--max-old-space-size=320", worker, JSON.stringify({ start, models })],
        {
          cwd: repo,
          timeout: timeoutMs,
          killSignal: "SIGKILL",
          maxBuffer: 1024 * 1024,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "inherit"],
        },
      );
      if (child.error || child.status !== 0)
        throw new Error(
          `unsealed ${start.id}: ${child.error?.message ?? "worker exit " + (child.signal ?? child.status)}\n${child.stderr}`,
        );
      return JSON.parse(child.stdout) as Measured;
    };
    const load = (s: Start, models?: Models) =>
      verify<Measured>(row(s), key(s, models));
    const perform = (s: Start, models?: Models) => {
      if (existsSync(row(s))) {
        const previous = load(s, models);
        console.log(`${s.id} reused (${previous.result.status})`);
        return previous;
      }
      const result = invoke(s, models);
      save(row(s), key(s, models), result);
      console.log(
        `${s.id} ${result.result.status}, ${result.result.completedGames} checked games, ${result.elapsedSeconds.toFixed(2)} s`,
      );
      return result;
    };
    const pilots = config.starts.filter((s) => s.phase === "pilot");
    const training = config.starts.filter((s) => s.phase === "training");
    const evaluation = config.starts.filter(
      (s) => s.phase === "known" || s.phase === "heldout",
    );
    const repeatPath = join(root, "pilot-repeat.json");
    if (command === "pilot") {
      const filter = process.argv[4];
      if (filter?.startsWith("pilot-")) {
        const chosen = pilots.find((s) => s.id === filter);
        assert(chosen, "pilot:unknown_start");
        perform(chosen);
      } else {
        const limit = Number(filter ?? 8);
        assert(
          Number.isSafeInteger(limit) && limit >= 1 && limit <= 8,
          "pilot:limit",
        );
        const failed: string[] = [];
        for (const s of pilots.slice(0, limit)) {
          try {
            perform(s);
          } catch (e) {
            if (!(e instanceof Error) || !e.message.startsWith("unsealed "))
              throw e;
            console.error(e.message);
            failed.push(s.id);
          }
        }
        assert(!failed.length, "pilot:unsealed " + failed.join(","));
      }
    } else if (command === "repeat") {
      const confirmed = pilots
        .filter((s) => existsSync(row(s)))
        .map((s) => [s, load(s)] as const)
        .find(([, x]) => x.result.status === "pair");
      assert(confirmed, "pilot:no_valid_pair_to_repeat");
      const [s, a] = confirmed;
      const repeat = invoke(s);
      assert.equal(
        a.outcomeHash,
        repeat.outcomeHash,
        "pilot:nonreproducible_pair",
      );
      if (existsSync(repeatPath)) verify(repeatPath, key(s));
      else
        save(repeatPath, key(s), {
          start: s.id,
          outcomeHash: a.outcomeHash,
          completedGames: repeat.result.completedGames,
        });
      console.log(`${s.id} reproduced exactly: ${a.outcomeHash}`);
    } else if (command === "training") {
      assert(
        pilots.every((s) => existsSync(row(s))),
        "pilot:incomplete",
      );
      assert(
        pilots.some((s) => load(s).result.status === "pair") &&
          existsSync(repeatPath),
        "pilot:unconfirmed_pair",
      );
      const block = Number(process.argv[4]);
      assert(
        Number.isSafeInteger(block) && block >= 1 && block <= 10,
        "training:specify_block_1_to_10",
      );
      for (const s of training.filter((s) => s.block === block)) perform(s);
    } else if (command === "fit") {
      if (existsSync(modelPath)) {
        fitted();
        console.log("Frozen models reused");
      } else {
        const rows = training
          .map((s) => load(s))
          .flatMap(({ result }) =>
            result.status === "pair" ? [result.pair] : [],
          );
        assert(rows.length, "training:no_valid_pairs");
        const models = {
          linear: train(rows, "linear"),
          neural: train(rows, "neural"),
        };
        save(modelPath, modelBinding, {
          models,
          trainingRows: rows.length,
          featureNames,
          trainingDigest: hash(rows),
          validation: {
            linear: validation(rows, "linear"),
            neural: validation(rows, "neural"),
          },
        });
        console.log(
          `Froze both models from ${rows.length} verified training pairs`,
        );
      }
    } else if (command === "evaluate") {
      const { models } = fitted();
      for (const s of evaluation) perform(s, models);
    } else {
      const models = existsSync(modelPath) ? fitted().models : undefined;
      const byPhase = config.starts.reduce<Record<string, unknown>>(
        (out, s) => {
          if (Object.hasOwn(out, s.phase)) return out;
          const starts = config.starts.filter((t) => t.phase === s.phase);
          const rows = starts
            .filter((t) => existsSync(row(t)))
            .map(
              (t) =>
                [
                  t,
                  load(
                    t,
                    models && evaluation.includes(t) ? models : undefined,
                  ),
                ] as const,
            );
          const status: Record<string, number> = {};
          for (const [, r] of rows)
            status[r.result.status] = (status[r.result.status] ?? 0) + 1;
          const pairs = rows.flatMap(([, r]) =>
            r.result.status === "pair" ? [r.result] : [],
          );
          const blocks = [...new Set(starts.map((t) => t.block))].map(
            (block) => {
              const members = rows.filter(([t]) => t.block === block);
              return {
                block,
                begun: members.length,
                expected: starts.filter((t) => t.block === block).length,
                completedGames: members.reduce(
                  (a, [, r]) => a + r.result.completedGames,
                  0,
                ),
                elapsedSeconds: members.reduce(
                  (a, [, r]) => a + r.elapsedSeconds,
                  0,
                ),
                peakRssKiB: Math.max(0, ...members.map(([, r]) => r.maxRssKiB)),
                checksum: hash(members.map(([t, r]) => [t.id, r.outcomeHash])),
              };
            },
          );
          const same = pairs.filter((r) => r.pair.target === 0).length;
          out[s.phase] = {
            planned: starts.length,
            status,
            blocks,
            pairs: pairs.length,
            changedWinners: pairs.length - same,
            corpGain: pairs.filter((r) => r.pair.target === 1).length,
            corpLoss: pairs.filter((r) => r.pair.target === -1).length,
            selection: rows.reduce<Record<string, number>>((acc, [, r]) => {
              if (!("selection" in r.result)) return acc;
              const x = r.result.selection;
              for (const k of [
                "eligible",
                "eligibleDecisions",
                "sixPointProtection",
                "reachableScore",
              ] as const)
                acc[k] = (acc[k] ?? 0) + x[k];
              for (const [k, n] of Object.entries(x.excluded))
                acc[k] = (acc[k] ?? 0) + n;
              return acc;
            }, {}),
            ...(s.phase === "known" || s.phase === "heldout"
              ? { evaluation: summarizeEvaluation(rows) }
              : {}),
          };
          return out;
        },
        {},
      );
      console.log(
        encode({
          designHash,
          version,
          base: config.base,
          phases: byPhase,
          ...(existsSync(repeatPath)
            ? { pilotRepeat: read<{ data: unknown }>(repeatPath).data }
            : {}),
          ...(models ? { modelsChecksum: hash(models) } : {}),
        }),
      );
    }
  }
}

function summarizeEvaluation(rows: readonly (readonly [Start, Measured])[]) {
  const methods = ["linear", "neural"];
  return Object.fromEntries(
    methods.map((method) => {
      const matched = rows.flatMap(([s, { result }]) => {
        if (result.status !== "evaluation") return [];
        const b = result.comparisons.find((x) => x.method === method);
        if (!b || "diagnosis" in b) return [];
        const a = result.reference;
        return [
          {
            group: s.corpGroup,
            a,
            b,
            delta:
              Number(b.game.winner === "corp") - Number(a.winner === "corp"),
          },
        ];
      });
      const deckDeltas = [...new Set(matched.map((x) => x.group))].map((g) => {
        const d = matched.filter((x) => x.group === g).map((x) => x.delta);
        return d.reduce((a, b) => a + b, 0) / d.length;
      });
      const delta = matched.map((x) => x.delta);
      return [
        method,
        {
          matched: matched.length,
          referenceWins: matched.filter((r) => r.a.winner === "corp").length,
          modelWins: matched.filter((r) => r.b.game.winner === "corp").length,
          winnerGains: delta.filter((x) => x > 0).length,
          winnerLosses: delta.filter((x) => x < 0).length,
          unchangedWinners: delta.filter((x) => x === 0).length,
          changedDecisions: matched.filter((x) => x.b.firstChanged !== null)
            .length,
          missingFollowUp: matched.reduce((a, x) => a + x.b.missingFollowUp, 0),
          scoringWindows: {
            reference: matched.reduce((a, x) => a + x.a.scoringWindows, 0),
            model: matched.reduce((a, x) => a + x.b.game.scoringWindows, 0),
          },
          pairedStartCI95: bootstrap(delta),
          deckClusterCI95: bootstrap(deckDeltas),
          examples: matched
            .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
            .filter((x) => x.b.firstChanged !== null)
            .slice(0, 5)
            .map((x) => ({ ...x.b.decision, winnerChange: x.delta })),
        },
      ];
    }),
  );
}
function bootstrap(d: number[]) {
  if (d.length < 2) return null;
  let state = 0x9dbc2581;
  const samples = Array.from(
    { length: 2000 },
    () =>
      d.reduce((total) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return total + d[state % d.length]!;
      }, 0) / d.length,
  ).sort((a, b) => a - b);
  return [samples[50], samples[1949]];
}
