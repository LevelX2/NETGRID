import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

import { runAiDecisionCheckpoint } from "../packages/ai/src/evaluation/decision-checkpoints/checkpoint-runner";
import type { AiDecisionCheckpointV1 } from "../packages/ai/src/evaluation/decision-checkpoints/checkpoint-types";

const root = new URL("../", import.meta.url);
const files = [
  "cp-723d40-latest-01-early-defense-d3.json",
  "cp-424a-02-inside-job-archives.json",
  "cp-daed3ad-latest-07-preserve-score-reserve-d52.json",
];
const warmups = 1;
const repetitions = 5;

function sha256(data: string) {
  return createHash("sha256").update(data).digest("hex");
}

function measure(file: string) {
  const raw = readFileSync(
    new URL(`data/scenarios/ai-decision-checkpoints/${file}`, root),
    "utf8",
  );
  const samplesMs: number[] = [];
  let resultSha256: string | undefined;
  for (let i = 0; i < warmups + repetitions; i++) {
    const input: AiDecisionCheckpointV1 = JSON.parse(raw);
    const start = performance.now();
    const result = runAiDecisionCheckpoint(input);
    const elapsed = performance.now() - start;
    if (!result.ok) throw new Error(`${file} run ${i + 1}: ${result.code}`);
    const digest = sha256(JSON.stringify(result));
    if (resultSha256 !== undefined && resultSha256 !== digest)
      throw new Error(`${file} run ${i + 1}: checkpoint_result_drift`);
    resultSha256 = digest;
    if (i >= warmups) samplesMs.push(Number(elapsed.toFixed(3)));
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  return {
    file,
    inputSha256: sha256(raw),
    resultSha256,
    samplesMs,
    minMs: sorted[0],
    medianMs: sorted[Math.floor(repetitions / 2)],
    maxMs: sorted.at(-1),
  };
}

function git(...args: string[]) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

const report = {
  scope: "runAiDecisionCheckpoint",
  commit: git("rev-parse", "HEAD"),
  dirty: Boolean(git("status", "--porcelain")),
  node: process.version,
  v8: process.versions.v8,
  platform: process.platform,
  arch: process.arch,
  warmups,
  repetitions,
  cases: files.map(measure),
  processPeakRssKiB: process.resourceUsage().maxRSS,
};
console.log(JSON.stringify(report, null, 2));
