import { Worker } from "node:worker_threads";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { statfsSync, readFileSync } from "node:fs";
import { setPriority, constants } from "node:os";
import { check, digest, slot, config, root, primary } from "./plan.mjs";
import {
  job,
  run,
  stage,
  storageMode,
  tx,
  now,
  home,
  accept,
  audit,
  status,
  verify,
} from "./store.mjs";
import { report } from "./report.mjs";
import { freshSeries } from "./fresh-series.mjs";

const reason = (e) =>
  /^lab_[a-z0-9_]+$/.test(e?.message)
    ? e.message
    : e?.code || "lab_internal_error";
export function simulate(file, settings, seconds) {
  return new Promise((ok, no) => {
    const w = new Worker(file, {
      execArgv: [],
      workerData: settings,
      stdout: true,
      stderr: true,
    });
    w.stdout.resume();
    w.stderr.resume();
    let timed = false;
    const timeout = setTimeout(() => {
      timed = true;
      w.terminate().then(() => ok({ exception: "timeout" }), no);
    }, seconds * 1000);

    w.once("message", (m) => {
      if (!timed) {
        clearTimeout(timeout);
        ok(m);
      }
    });
    w.once("error", () => {
      clearTimeout(timeout);
      no(Error("lab_worker_error"));
    });
    w.once("exit", (code) => {
      clearTimeout(timeout);
      if (!timed) no(Error("lab_worker_exit_" + code));
    });
  });
}
function errorInfo(m) {
  const f = m.failures?.[0];
  if (m.exception)
    return { error: m.exception, kind: m.kind, source: "simulation" };
  if (m.terminationKind === "action_limit")
    return {
      error: "action_limit",
      actions: m.actions,
      source: "simulation",
      finalHash: m.finalStateHash,
    };
  if (m.terminationKind === "runtime_failure")
    return {
      error: f?.code || "runtime_failure",
      ...f,
      actions: m.actions,
      source: "simulation",
      finalHash: m.finalStateHash,
    };
  return null;
}
export function recover(j) {
  const { db } = j;
  tx(db, () => {
    db.prepare(
      "update attempts set ended=?,error='interrupted' where ended is null",
    ).run(now());
    db.exec(
      "update cases set state='open' where state='running';update run set state='running' where state='queued'",
    );
  });
}
function take(j) {
  const { db, p } = j;
  return tx(db, () => {
    const { state } = run(j);
    if (state === "pausing") {
      db.exec("update run set state='paused'");
      return;
    }
    if (state !== "running") return;
    const row = db
      .prepare(
        "select n from cases where state='open' and block<=? order by n limit 1",
      )
      .get(stage(j));
    if (!row) return;
    const x = slot(p, row.n);
    db.prepare("update cases set state='running' where n=?").run(x.n);
    const at = now();
    db.prepare("update run set heartbeat=?").run(at);
    const id = db
      .prepare("insert into attempts(n,started) values(?,?)")
      .run(x.n, at).lastInsertRowid;
    return { x, id };
  });
}
export function save(j, { x, id }, m) {
  const { db } = j;
  const problem = errorInfo(m);
  const fatal =
    m.replayErrors > 0 ||
    (!problem &&
      (m.replayOk === false || m.errors || m.measurements?.length !== 1));
  const issue = fatal
    ? {
        error:
          m.measurements?.length !== 1
            ? "lab_measurement_count"
            : "lab_invalid_replay",
      }
    : problem;
  tx(db, () => {
    const end = now();
    check(
      db
        .prepare(
          "update attempts set ended=?,error=?,details=? where id=? and n=? and ended is null",
        )
        .run(end, issue?.error ?? null, JSON.stringify(issue), id, x.n)
        .changes === 1,
      "lab_stale_result",
    );
    if (issue) db.prepare("update cases set state='failed' where n=?").run(x.n);
    else accept(j, x, m);
    db.prepare(
      "update run set heartbeat=?,lastResult=?,peakRss=max(peakRss,?)",
    ).run(end, end, process.memoryUsage.rss());
  });
  if (fatal) throw Error(issue.error);
}
export function block(j, error) {
  tx(j.db, () => {
    j.db
      .prepare("update attempts set error=?,ended=? where ended is null")
      .run(error, now());
    j.db.exec("update cases set state='failed' where state='running'");
    j.db.prepare("update run set state='blocked',error=?").run(error);
  });
}
function finish(j) {
  const { db, p } = j;
  const current = status(j);
  if (current.state === "paused" || current.state === "queued") return;
  if (current.state === "pausing") {
    db.exec("update run set state='paused'");
    return;
  }
  const next =
    current.state === "stopping"
      ? "stopped"
      : current.failed
        ? "review"
        : current.stage + 1 === p.cfg.stages.length
          ? "completed"
          : "stage";
  check(next === "stopped" || current.open === 0, "lab_unfinished");
  report(j, next);
  db.prepare("update run set state=?,heartbeat=?").run(next, now());
}
export async function execute(j, play = simulate) {
  const { p, dir, db } = j;
  const mode = storageMode(db);
  check(mode !== "archived", "lab_already_archived");
  const file = join(dir, "game.mjs");
  let heartbeat, heartbeatError;
  try {
    // A concurrent pause or stop may have won the race with first materialization.
    if (mode === "planned") {
      tx(db, () => {
        const { state } = run(j);
        check(["paused", "stopping"].includes(state), "lab_runtime_not_bound");
        if (state === "stopping") finish(j);
      });
      return;
    }
    check(
      p.node === process.version && digest(readFileSync(file)) === j.package,
      "lab_runtime_changed",
    );
    recover(j);
    audit(j);
    heartbeat = setInterval(() => {
      try {
        db.prepare("update run set heartbeat=?,peakRss=max(peakRss,?)").run(
          now(),
          process.memoryUsage.rss(),
        );
      } catch (e) {
        heartbeatError = e;
      }
    }, 15000);
    while (true) {
      if (heartbeatError) throw heartbeatError;
      const disk = statfsSync(dir);
      check(
        disk.bavail * disk.bsize >= p.cfg.reserveMiB * 1048576,
        "lab_disk_reserve",
      );
      const work = take(j);
      if (!work) break;
      check(digest(readFileSync(file)) === j.package, "lab_runtime_changed");
      const m = await play(file, config(p, work.x), p.cfg.timeoutSeconds);
      save(j, work, m);
      if (
        mode !== "slim" &&
        (work.x.n + 1) % p.size === 0 &&
        work.x.n + 1 < stage(j) * p.size
      )
        tx(db, () => report(j));
    }
    tx(db, () => finish(j));
  } catch (e) {
    block(j, reason(e));
  } finally {
    clearInterval(heartbeat);
  }
}
export function dispatcherActive() {
  const lock = new DatabaseSync(join(home, "dispatch.sqlite"));
  try {
    lock.exec("BEGIN IMMEDIATE; ROLLBACK");
    return false;
  } catch (e) {
    if (e.errcode === 5) return true;
    throw e;
  } finally {
    lock.close();
  }
}
const waiting = (q) => q.prepare("select id from jobs order by rowid").all();
function pending(q) {
  for (const { id } of waiting(q)) {
    const j = job(q, id);
    try {
      if (["running", "queued", "pausing", "stopping"].includes(run(j).state))
        return id;
    } finally {
      j.db.close();
    }
  }
}
// SQLite releases this separate writer lock if the controller dies.
export async function drain(
  q,
  ready = () => {},
  series = root === primary && !process.env.NETGRID_LAB_TEST_DIR
    ? freshSeries
    : null,
) {
  setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
  const lock = new DatabaseSync(join(home, "dispatch.sqlite"));
  try {
    for (;;) {
      try {
        lock.exec("BEGIN IMMEDIATE");
      } catch (e) {
        if (e.errcode !== 5) throw e;
        ready("active");
        return;
      }
      ready("started");
      let id;
      while ((id = pending(q))) {
        if (series) {
          // A long-lived dispatcher must not reuse cached planner/engine modules.
          try {
            await series(id);
          } catch (e) {
            const failed = job(q, id);
            try {
              if (
                !["paused", "stopping", "stopped"].includes(run(failed).state)
              )
                block(failed, reason(e));
            } finally {
              failed.db.close();
            }
          }
          continue;
        }
        const j = job(q, id);
        try {
          await execute(j);
        } finally {
          j.db.close();
        }
      }
      lock.exec("COMMIT");
      // Close the race with a concurrent enqueue just before lock release.
      if (!pending(q)) return;
    }
  } finally {
    lock.close();
  }
}
// Reproduction is a separate observation. Never turn a diagnostic replay into a scored retry.
export async function inspectFailures(j, play = simulate) {
  const { db, p } = j;
  const file = join(j.dir, "game.mjs");
  check(
    ["completed", "stage", "stopped", "review", "blocked", "paused"].includes(
      run(j).state,
    ),
    "lab_still_active",
  );
  audit(j);
  const rows = db
    .prepare(
      `select * from attempts where id in
 (select max(a.id) from attempts a join cases c on c.n=a.n where c.state='failed' group by a.n)
 and error is not null and checked is null`,
    )
    .all();
  for (const row of rows) {
    const before = JSON.parse(row.details || "{}");
    if (before.source !== "simulation") continue;
    check(
      p.node === process.version && digest(readFileSync(file)) === j.package,
      "lab_runtime_changed",
    );
    const x = slot(p, row.n);
    const result = await play(
      file,
      { ...config(p, x), replayPolicy: "always" },
      p.cfg.timeoutSeconds,
    );
    const after = errorInfo(result);
    if (!after) verify(p, x, result);
    const same =
      after &&
      ["error", "owner", "at", "side", "timing", "actions", "finalHash"].every(
        (k) => before[k] === after[k],
      );
    const diagnosis = {
      outcome: !after
        ? "not_reproduced"
        : same
          ? "reproduced"
          : "different_error",
      observed: after,
      finalHash: result.finalStateHash,
    };
    const update = db
      .prepare(
        "update attempts set details=?,checked=? where id=? and checked is null and exists(select 1 from cases where n=? and state='failed')",
      )
      .run(JSON.stringify({ ...before, diagnosis }), now(), row.id, row.n);
    check(update.changes === 1, "lab_case_changed");
  }
}
