import { jobParent } from "./netgrid-work.mjs";
import { testEnvironment } from "./lib/job-environment.mjs";
import { build } from "esbuild";
import { aiTestImports } from "./ai-test-imports.mjs";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism, totalmem } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const aiPackageRoot = path.join(root, "packages", "ai");
const vitestCli = path.join(root, "node_modules", "vitest", "vitest.mjs");
function shardGroup(count) {
  return Array.from({ length: count }, (_, index) => ({
    label: `test:shard:${index + 1}/${count}`,
    value: `${index + 1}/${count}`,
  }));
}
const localShards = shardGroup(3);
const selectableShards = [...localShards, ...shardGroup(5)];
const args = process.argv.slice(2);
const selectedShard =
  args.length === 1
    ? selectableShards.find(({ value }) => args[0] === `--shard=${value}`)
    : undefined;
if (args.length > 0 && !selectedShard) {
  throw new Error(
    "Expected no arguments or exactly one --shard=N/3 or --shard=N/5 with a valid index.",
  );
}
const shards = selectedShard ? [selectedShard] : localShards;
const shardValues = shards.map(({ value }) => value).join(", ");
// The five CI shards reuse workers and run them in parallel.
const reuseWorkers = selectedShard?.value.endsWith("/5") ?? false;
// A reused worker can grow beyond two GiB. Three on eight GiB lost a worker.
const workers = reuseWorkers
  ? Math.max(
      1,
      Math.min(
        4,
        availableParallelism(),
        Math.floor(totalmem() / 3.5 / 2 ** 30),
      ),
    )
  : 1;
const startedAt = performance.now();

process.stdout.write(
  `Starting AI test shards [${shardValues}] (${workers} Vitest worker${workers > 1 ? "s" : ""} per shard${shards.length > 1 ? ", running in parallel" : ""}).\n`,
);

// One fresh dependency graph per invocation. Keep AI sources, test doubles
// and fixtures in Vitest and evaluate the shared chunks in forks.
const directory = mkdtempSync(
  path.join(
    jobParent("Builds") ?? path.join(aiPackageRoot, "node_modules"),
    ".ai-shards-",
  ),
);
let results;
try {
  const { bundled, imports } = aiTestImports(aiPackageRoot);
  const aliases = await bundleDependencies(directory, imports);
  const manifest = path.join(directory, "manifest.json");
  writeFileSync(manifest, JSON.stringify({ aliases, bundled, reuseWorkers }));
  results = await Promise.all(shards.map((shard) => runShard(shard, manifest)));
} finally {
  rmSync(directory, { recursive: true, maxRetries: 3 });
}

const durationSeconds = ((performance.now() - startedAt) / 1_000).toFixed(1);
const failed = results.filter(({ code }) => code !== 0);

if (failed.length === 0) {
  process.stdout.write(
    `All ${shards.length} AI test shards passed in ${durationSeconds}s (selected: ${shardValues}).\n`,
  );
} else {
  process.stderr.write(
    `${failed.length} of ${shards.length} AI test shards failed after ${durationSeconds}s (selected: ${shardValues}): ${failed
      .map(({ label, code }) => `${label} (exit ${code})`)
      .join(", ")}.\n`,
  );
  process.exitCode = 1;
}

async function bundleDependencies(outdir, imports) {
  const entries = imports.map((id, index) => ["module-" + index, id]);
  await build({
    absWorkingDir: aiPackageRoot,
    entryPoints: Object.fromEntries(entries),
    outdir,
    platform: "node",
    target: "node24",
    format: "esm",
    bundle: true,
    splitting: true,
    sourcemap: "linked",
    outExtension: { ".js": ".mjs" },
  });
  return Object.fromEntries(
    entries.map(([name, id]) => [
      id,
      path.join(outdir, name + ".mjs").replaceAll("\\", "/"),
    ]),
  );
}

function runShard({ label, value }, manifest) {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        vitestCli,
        "run",
        "--config=vitest.shards.mjs",
        `--maxWorkers=${workers}`,
        // Parallel workers slow each other down on shared cores.
        `--testTimeout=${reuseWorkers ? 60000 : 30000}`,
        `--shard=${value}`,
      ],
      {
        cwd: aiPackageRoot,
        env: {
          ...process.env,
          ...testEnvironment(),
          NETGRID_AI_TEST_MANIFEST: manifest,
          NODE_COMPILE_CACHE: path.join(directory, "compile"),
        },
        stdio: "inherit",
      },
    );

    child.on("error", (error) => {
      process.stderr.write(`[${label}] could not start: ${error.message}\n`);
      resolve({ label, code: 1 });
    });
    child.on("exit", (code, signal) => {
      const exitCode = code ?? 1;
      process.stdout.write(
        `[${label}] finished with exit ${exitCode}${signal ? ` (${signal})` : ""}.\n`,
      );
      resolve({ label, code: exitCode });
    });
  });
}
