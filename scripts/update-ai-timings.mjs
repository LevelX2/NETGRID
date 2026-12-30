import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  partitionAiTests,
  validateAiTimings,
} from "./lib/ai-shard-partition.mjs";
import { ISOLATED_FROM_MS, readAiTimings } from "./lib/ai-shared-tests.mjs";

const count = 6;
function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function updateAiTimings(previous, keys, reports, run) {
  const plan = partitionAiTests(
    keys.map((key) => ({ key })),
    count,
    previous,
  );
  const startup = previous.source.workerStartupMs;
  if (
    !Number.isSafeInteger(startup) ||
    startup < 0 ||
    startup >= ISOLATED_FROM_MS ||
    reports.length !== count
  )
    throw new Error("ai_timing_profile_invalid");

  const files = {};
  for (const [i, report] of reports.entries()) {
    if (
      report.shard.index !== i + 1 ||
      report.shard.count !== count ||
      report.commit !== run.commit ||
      report.runId !== run.runId
    )
      throw new Error("ai_timing_run_mismatch");
    const expected = new Set(plan.shards[i].entries.map(({ key }) => key));
    const ratios = [];
    const samples = report.measurements.map(({ key, project, ms }) => {
      if (
        !expected.delete(key) ||
        !Number.isSafeInteger(ms) ||
        ms < 1 ||
        !["bundled", "source", "shared"].includes(project)
      )
        throw new Error("ai_timing_sample_invalid: " + key);
      const old = previous.files[key];
      const isolated = project === "source" || old >= ISOLATED_FROM_MS;
      const prior =
        old === undefined ? undefined : old - (isolated ? startup : 0);
      if (prior >= 500) ratios.push(ms / prior);
      return { key, project, ms, prior };
    });
    if (expected.size)
      throw new Error("ai_timing_missing: " + [...expected].join(", "));

    // Correct for relative runner speed using the stable part of this shard.
    // Avoid extrapolating from a handful of tests or accumulating startup costs.
    const factor = ratios.length >= 10 ? median(ratios) : 1;
    for (const { key, project, ms, prior } of samples) {
      const current = ms / factor;
      const duration = Math.max(
        1,
        Math.round(prior > 0 ? (prior + current) / 2 : current),
      );
      files[key] =
        duration +
        (project === "source" || duration >= ISOLATED_FROM_MS ? startup : 0);
    }
  }
  return validateAiTimings({
    schemaVersion: 1,
    source: {
      repository: previous.source.repository,
      runId: run.runId,
      commit: run.commit,
      previousRunId: previous.source.runId,
      workerStartupMs: startup,
    },
    newFileDurationMs: Math.round(median(Object.values(files))),
    files,
  });
}

if (import.meta.main) {
  const previous = readAiTimings();
  const keys = globSync("src/**/*.test.ts", { cwd: "packages/ai" }).map((key) =>
    key.replaceAll("\\", "/"),
  );
  const parts = Array.from({ length: count }, (_, i) =>
    JSON.parse(
      readFileSync(
        path.join(
          process.env.NETGRID_AI_TIMING_DIR,
          "part-" + (i + 1) + ".json",
        ),
        "utf8",
      ),
    ),
  );
  const profile = updateAiTimings(previous, keys, parts, {
    runId: Number(process.env.GITHUB_RUN_ID),
    commit: process.env.GITHUB_SHA,
  });
  const target = ".netgrid-ci/ai-timings.json";
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(profile));
  console.log(
    "AI timings: " +
      keys.length +
      " files, run " +
      previous.source.runId +
      " -> " +
      profile.source.runId,
  );
}
