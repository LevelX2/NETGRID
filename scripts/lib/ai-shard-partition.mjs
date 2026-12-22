import path from "node:path";

const compareKeys = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function testPath(value) {
  return (
    typeof value === "string" &&
    /^src\/.+\.(?:test|spec)\.[cm]?[jt]sx?$/.test(value) &&
    !value.includes("\\") &&
    !value.split("/").some((part) => part === "." || part === ".." || !part)
  );
}

export function validateAiTimings(data) {
  if (
    data?.schemaVersion !== 1 ||
    data.source?.repository !== "LevelX2/NETGRID" ||
    !/^[a-f0-9]{40}$/.test(data.source?.commit ?? "") ||
    !Number.isSafeInteger(data.source?.runId) ||
    data.source.runId < 1 ||
    !Number.isSafeInteger(data.newFileDurationMs) ||
    data.newFileDurationMs < 1 ||
    !data.files ||
    typeof data.files !== "object" ||
    Array.isArray(data.files) ||
    Object.keys(data.files).length === 0
  )
    throw new Error("ai_shard_timings_invalid");
  for (const [file, duration] of Object.entries(data.files)) {
    if (!testPath(file) || !Number.isSafeInteger(duration) || duration < 1)
      throw new Error(`ai_shard_timing_invalid: ${file}`);
  }
  return data;
}

export function aiTestPath(root, moduleId) {
  const relative = path.relative(root, moduleId).replaceAll("\\", "/");
  if (!testPath(relative))
    throw new Error(`ai_shard_test_path_invalid: ${relative}`);
  return relative;
}

// Scheduling only: every discovered spec is retained, independently of whether
// its duration has been measured. New files use the declared measured median.
export function partitionAiTests(entries, count, input) {
  const timings = validateAiTimings(input);
  if (!Number.isSafeInteger(count) || count < 1 || count > entries.length)
    throw new Error("ai_shard_count_invalid");
  const seen = new Set();
  const estimatedFiles = [];
  const weighted = entries
    .map((entry) => {
      if (!testPath(entry.key) || seen.has(entry.key))
        throw new Error(`ai_shard_duplicate_or_invalid_test: ${entry.key}`);
      seen.add(entry.key);
      const measured = Object.hasOwn(timings.files, entry.key);
      if (!measured) estimatedFiles.push(entry.key);
      return {
        ...entry,
        durationMs: measured
          ? timings.files[entry.key]
          : timings.newFileDurationMs,
      };
    })
    .sort((a, b) => b.durationMs - a.durationMs || compareKeys(a.key, b.key));
  const shards = Array.from({ length: count }, () => ({
    entries: [],
    durationMs: 0,
  }));
  for (const entry of weighted) {
    let target = 0;
    for (let i = 1; i < count; i++) {
      const a = shards[i],
        b = shards[target];
      if (
        a.durationMs < b.durationMs ||
        (a.durationMs === b.durationMs && a.entries.length < b.entries.length)
      )
        target = i;
    }
    shards[target].entries.push(entry);
    shards[target].durationMs += entry.durationMs;
    if (!Number.isSafeInteger(shards[target].durationMs))
      throw new Error("ai_shard_duration_overflow");
  }
  return { shards, estimatedFiles: estimatedFiles.sort(compareKeys) };
}
