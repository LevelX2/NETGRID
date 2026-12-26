// Input is sorted by descending cost, then by a stable file identifier.
export function distributeTests(weighted, count) {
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
      throw new Error("test_shard_duration_overflow");
  }
  return shards;
}
