import { mainSource } from "./main-source.mjs";
import { setPriority, constants } from "node:os";

setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);

// Every series gets fresh imports, even while the parent dispatcher stays alive.
let initialRevision, sourceError;
try {
  initialRevision = mainSource();
} catch (e) {
  sourceError = e;
}
const { queue, job, run } = await import("./store.mjs");
const { prepareSeries, currentSnapshot } = await import("./start-current.mjs");
const { execute, block } = await import("./dispatch.mjs");
// Load the synchronizer together with its store before a long series.
const { synchronize } = await import("./sync.mjs");
const q = queue();
let j = job(q, process.argv[2]);
try {
  const next = await prepareSeries(j, (original) => {
    if (sourceError) throw sourceError;
    return currentSnapshot(original, initialRevision, mainSource);
  });
  if (next !== j) {
    j.db.close();
    j = next;
  }
  await execute(j);
  if (
    !process.env.NETGRID_LAB_TEST_DIR &&
    ["completed", "review", "stage"].includes(run(j).state) &&
    j.p.cfg.purpose !== "diagnostic"
  ) {
    try {
      await synchronize(q, [j.id]);
    } catch (error) {
      j.db
        .prepare("UPDATE run SET error=?")
        .run("lab_sync:" + String(error.code ?? error.message));
    }
  }
} catch (e) {
  if (["queued", "running"].includes(run(j).state))
    block(
      j,
      /^lab_[a-z0-9_]+$/.test(e?.message) ? e.message : "lab_refresh_failed",
    );
  else if (!["paused", "stopping", "stopped"].includes(run(j).state)) throw e;
} finally {
  j.db.close();
  q.close();
}
