import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { check, digest, plan, bundle } from "./plan.mjs";
import {
  createJobFiles,
  storageMode,
  tx,
  run,
  job,
  now,
  guardRetries,
  registerArchive,
} from "./store.mjs";

export function unstarted(j) {
  return (
    run(j).state === "queued" &&
    run(j).stage === 0 &&
    j.db.prepare("select count(*) n from attempts").get().n === 0 &&
    !j.db
      .prepare(
        "select 1 from cases where state!='open' or game is not null or checksum is not null",
      )
      .get() &&
    j.db.prepare("select count(*) n from deck_performance_games").get().n === 0
  );
}

function binding(j) {
  check(
    j.queueDb
      .prepare(
        "select 1 from jobs where id=? and dir=? and hash=? and package=?",
      )
      .get(j.id, j.dir, j.hash, j.package),
    "lab_job_changed",
  );
}

export async function currentSnapshot(j, initialRevision, source) {
  check(initialRevision === source(), "lab_refresh_main_changed");
  const p = plan({ ...j.p.cfg, revision: "HEAD" });
  check(p.cfg.revision === initialRevision, "lab_refresh_main_changed");
  const bytes = await bundle();
  check(initialRevision === source(), "lab_refresh_main_changed");
  return {
    p,
    bytes,
    validate: () =>
      check(initialRevision === source(), "lab_refresh_main_changed"),
  };
}

function sameInputs(j, p) {
  const { revision: oldRevision, ...oldCfg } = j.p.cfg;
  const { revision: newRevision, ...newCfg } = p.cfg;
  check(
    p.matchIdVersion === 2 &&
      [1, 2].includes(j.p.matchIdVersion) &&
      digest(oldCfg) === digest(newCfg) &&
      p.size === j.p.size &&
      digest(p.decks) === digest(j.p.decks) &&
      digest(p.profiles) === digest(j.p.profiles) &&
      digest(p.baseline) === digest(j.p.baseline) &&
      p.trace === j.p.trace &&
      p.measurementVersion === j.p.measurementVersion &&
      p.formatRevision === j.p.formatRevision,
    "lab_refresh_inputs_changed",
  );
}

// Keep the plan and all previous observations on resume. Only the next
// attempts receive the newly captured program and its actual build.
export async function prepareSeries(j, capture) {
  if (
    j.p.cfg.purpose === "diagnostic" ||
    !["queued", "running"].includes(run(j).state)
  )
    return j;
  if (unstarted(j)) return refreshUnstarted(j, capture);
  check(j.p.matchIdVersion === 2, "lab_legacy_retry_locked");
  binding(j);
  const { p, bytes, validate } = await capture(j);
  sameInputs(j, p);
  validate();
  return tx(j.db, () => {
    binding(j);
    if (!["queued", "running"].includes(run(j).state)) return j;
    guardRetries(
      j,
      j.db
        .prepare(
          `SELECT n FROM cases c WHERE state IN ('open','running')
      AND EXISTS(SELECT 1 FROM attempts a WHERE a.n=c.n)`,
        )
        .all()
        .map((row) => row.n),
    );
    validate();
    return bind(j, p, bytes);
  });
}

function bind(j, p, bytes) {
  j.execution = {
    revision: p.cfg.revision,
    buildNumber: p.buildNumber,
    simulator: digest(bytes),
    program: bytes.toString("utf8"),
  };
  return j;
}

// Publication changes only the queue pointer. Old files, attempts and results survive.
export async function refreshUnstarted(j, capture) {
  if (j.p.cfg.purpose === "diagnostic" || !unstarted(j)) return j;
  binding(j);
  const { p, bytes, validate } = await capture(j);
  sameInputs(j, p);
  validate();
  return tx(j.db, () => {
    binding(j);
    if (!unstarted(j)) return j; // A concurrent pause or stop has priority.
    const mode = storageMode(j.db);
    const file = join(j.dir, "game.mjs");
    if (mode === "planned" || mode === "session") {
      check(!existsSync(file), "lab_unexpected_runtime");
    } else {
      if (existsSync(file))
        check(digest(readFileSync(file)) === j.package, "lab_runtime_changed");
      if (
        existsSync(file) &&
        digest(p) === j.hash &&
        digest(bytes) === j.package
      )
        return bind(j, p, bytes);
    }
    const dir = createJobFiles(p, bytes, "session");
    const hash = digest(p),
      pkg = digest(bytes);
    writeFileSync(
      join(dir, "refresh.json"),
      JSON.stringify(
        {
          at: now(),
          previous: {
            dir: j.dir,
            revision: j.p.cfg.revision,
            matchIdVersion: j.p.matchIdVersion,
            hash: j.hash,
            package: j.package,
          },
          current: {
            revision: p.cfg.revision,
            matchIdVersion: p.matchIdVersion,
            hash,
            package: pkg,
          },
        },
        null,
        2,
      ),
      { flag: "wx" },
    );
    validate();
    tx(j.queueDb, () => {
      check(
        j.queueDb
          .prepare(
            "update jobs set dir=?,hash=?,package=? where id=? and dir=? and hash=? and package=?",
          )
          .run(dir, hash, pkg, j.id, j.dir, j.hash, j.package).changes === 1,
        "lab_job_changed",
      );
      registerArchive(j.queueDb, p);
    });
    return bind(job(j.queueDb, j.id), p, bytes);
  });
}
