import { resolve } from "node:path";
import { SqliteMatchStorage } from "../../apps/server/src/storage-sqlite.ts";

export function recoverPerformance(
  path: string,
  destination: string,
  revision?: string,
) {
  if (resolve(path) === resolve(destination))
    throw Error("performance_source_equals_target");
  if (
    revision !== undefined &&
    !/^[a-f0-9]{40}(?:\+local-[a-f0-9]{16})?$/.test(revision)
  )
    throw Error("performance_invalid_revision");
  const source = new SqliteMatchStorage({
    dbPath: path,
    performanceReadOnly: true,
  });
  const summary = {
    expected: 0,
    recovered: 0,
    alreadyPresent: 0,
    unplayed: 0,
    problems: [] as { id: string; code: string }[],
  };
  try {
    const initial = source.performanceInventory();
    for (const m of initial) {
      if (
        !["finished", "forfeited", "abandoned", "cancelled"].includes(m.status)
      ) {
        summary.problems.push({ id: m.id, code: "match_not_terminal" });
        continue;
      }
      if (!m.version && ["cancelled", "abandoned"].includes(m.status)) {
        summary.unplayed++;
        continue;
      }
      summary.expected++;
      try {
        const inserted = source.reconcilePerformance(
          m.id,
          { channel: "local", path: destination, revision: revision ?? "" },
          revision,
        );
        if (inserted) summary.recovered++;
        else summary.alreadyPresent++;
      } catch (error) {
        const code =
          error instanceof Error && /^performance_[a-z_]+$/.test(error.message)
            ? error.message
            : "performance_source_or_destination_error";
        summary.problems.push({ id: m.id, code });
      }
    }
    if (
      JSON.stringify(initial) !== JSON.stringify(source.performanceInventory())
    )
      throw Error("performance_source_changed");
    if (
      summary.problems.length ||
      summary.expected !== summary.recovered + summary.alreadyPresent
    )
      throw Error("performance_recovery_incomplete " + JSON.stringify(summary));
    return summary;
  } finally {
    source.close();
  }
}
