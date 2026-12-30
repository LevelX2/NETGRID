import { readFileSync } from "node:fs";
import { validateAiTimings } from "./ai-shard-partition.mjs";

// Long files gain little from a warm worker and keep the most memory.
export const ISOLATED_FROM_MS = 10_000;

export function readAiTimings() {
  return validateAiTimings(
    JSON.parse(
      readFileSync(
        process.env.NETGRID_AI_TIMINGS_FILE ??
          new URL("../ai-test-timings.json", import.meta.url),
        "utf8",
      ),
    ),
  );
}

export function splitSharedAiTests(
  bundled,
  reuseWorkers,
  timings = readAiTimings(),
) {
  if (!reuseWorkers) return { isolated: bundled, shared: [] };
  const long = (file) => timings.files[file] >= ISOLATED_FROM_MS;
  return {
    isolated: bundled.filter(long),
    shared: bundled.filter((file) => !long(file)),
  };
}

// Vitest keeps a worker only while the next queued file can reuse it. Isolated
// files therefore run first. Longest first keeps the last worker from lagging.
export function orderAiTests(entries, timings = readAiTimings()) {
  const duration = ({ key }) => timings.files[key] ?? timings.newFileDurationMs;
  return [...entries].sort(
    (a, b) =>
      Number(a.shared) - Number(b.shared) ||
      duration(b) - duration(a) ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
}
