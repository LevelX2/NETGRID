import { existsSync, lstatSync, readFileSync, unlinkSync } from "node:fs";
import { join, dirname, basename, resolve } from "node:path";
import { workDirectories } from "../netgrid-work.mjs";
import { DatabaseSync } from "node:sqlite";
import { readPerformanceTurns } from "../../packages/ai/src/deck-performance-local.ts";
import { check, digest, primary, root } from "./plan.mjs";
import { intervals } from "./stalls.mjs";
import {
  archiveBinding,
  audit,
  home,
  hasArchiveQueue,
  initializeStorage,
  job,
  status,
  storageMode,
  tx,
} from "./store.mjs";

// A ledger hit alone does not prove that the corresponding measurements,
// build and both calculated deck profiles are still present.
export function verifyRegistry(db, j, rows) {
  const get = db.prepare(`SELECT l.job,l.plan_hash,l.checksum,g.*,b.build_number
    FROM deck_performance_lab l JOIN deck_performance_games g
    ON g.id=l.game AND g.sample=l.sample
    JOIN deck_performance_builds b ON b.revision=g.revision WHERE l.sample=?`);
  for (const {
    sample,
    game,
    checksum,
    g,
    metrics,
    revision,
    buildNumber,
  } of rows) {
    const row = get.get(sample);
    const { players, turns, pauses, ...result } = g;
    check(
      row &&
        row.job === j.id &&
        row.plan_hash === j.hash &&
        row.id === game &&
        row.source === "simulation" &&
        row.purpose === j.p.cfg.purpose &&
        row.revision === revision &&
        row.build_number === buildNumber &&
        row.checksum === checksum &&
        row.result === JSON.stringify(result) &&
        row.players === JSON.stringify(players) &&
        row.metrics === JSON.stringify(metrics),
      "lab_archive_registry",
    );
    const stored = JSON.parse(row.turns);
    if (stored?.storage === "lab-summary-1") {
      check(
        g.replayOk === null &&
          stored.checksum === checksum &&
          stored.binding === digest([result, players, metrics, checksum]),
        "lab_archive_registry",
      );
    } else {
      check(
        digest([result, players, readPerformanceTurns(row.turns)]) === checksum,
        "lab_archive_registry",
      );
    }
  }
}

function retainedDigest(db) {
  return digest(
    db
      .prepare(
        `SELECT id,sample,recorded_at,source,purpose,revision,result,players,metrics
    FROM deck_performance_games ORDER BY rowid`,
      )
      .all(),
  );
}

function runtime(j) {
  const file = join(j.dir, "game.mjs");
  const st = lstatSync(file);
  check(
    st.isFile() &&
      !st.isSymbolicLink() &&
      st.nlink === 1 &&
      digest(readFileSync(file)) === j.package,
    "lab_runtime_changed",
  );
  return { file, bytes: st.size };
}

// Only explicitly reviewed legacy data can supply a digest of the retained columns.
// The automatic queue never supplies it. A crash after
// commit leaves a valid archive and at worst an extra, hash-bound worker.
export function archive(j, registry, expect, legacyReceipt, partial = false) {
  const { db } = j;
  const preview = tx(db, () => {
    const s = status(j),
      mode = storageMode(db);
    check(
      (["slim", "session", "archived"].includes(mode) ||
        (mode === "legacy" && legacyReceipt !== undefined)) &&
        (j.p.cfg.purpose === "selfplay" ||
          (j.p.cfg.purpose === "reference" &&
            ["session", "archived"].includes(mode))) &&
        (partial
          ? mode === "session" &&
            ["review", "stage"].includes(s.state) &&
            s.verified > 0 &&
            legacyReceipt === undefined
          : s.state === "completed") &&
        !s.error &&
        (!s.failures || mode === "session" || mode === "archived") &&
        (partial || !s.failed) &&
        !s.open &&
        s.verified === s.attempts - s.failures &&
        s.verified + s.failed ===
          (partial ? s.stageTarget : j.p.size * j.p.cfg.stages.at(-1)) &&
        !db.prepare("SELECT 1 FROM attempts WHERE ended IS NULL").get() &&
        !diagnosisPending(j.dir) &&
        j.queueDb
          .prepare(
            "SELECT 1 FROM jobs WHERE id=? AND dir=? AND hash=? AND package=?",
          )
          .get(j.id, j.dir, j.hash, j.package),
      "lab_archive_protected",
    );
    check(
      db.prepare("PRAGMA quick_check").get().quick_check === "ok",
      "lab_sqlite_integrity",
    );
    const rows = audit(j);
    verifyRegistry(registry, j, rows);
    if (legacyReceipt !== undefined)
      check(legacyReceipt === retainedDigest(db), "lab_archive_legacy_changed");
    const fingerprint = digest([
      j.id,
      j.dir,
      j.hash,
      j.package,
      partial,
      rows.map((r) => [r.game, r.checksum, r.metrics]),
    ]);
    const file =
      mode === "session" ||
      (mode === "archived" && !existsSync(join(j.dir, "game.mjs")))
        ? { file: null, bytes: 0 }
        : runtime(j);
    if (expect !== undefined) {
      check(expect === fingerprint, "lab_archive_changed");
      if (mode !== "archived") {
        const save = db.prepare(
          "UPDATE deck_performance_games SET turns=? WHERE id=? AND sample=?",
        );
        for (const row of rows) {
          if (row.g.pauses) continue;
          const { turns, ...result } = row.g;
          const pauses = intervals(turns, { notice: 1 }).map(
            ({ priority, overlap, ...p }) => p,
          );
          const binding = archiveBinding(j, row, result, row.metrics, pauses);
          check(
            save.run(
              JSON.stringify({ storage: "lab-archive-1", pauses, binding }),
              row.game,
              row.sample,
            ).changes === 1,
            "lab_archive_write",
          );
        }
        if (mode === "session" && !partial) {
          // All cases now have confirmed measurements. Retain the issue code
          // and attempt provenance, not the detailed failure payload.
          db.exec("UPDATE attempts SET details=NULL WHERE error IS NOT NULL");
        }
        if (!partial) {
          if (mode === "legacy") initializeStorage(db, "archived");
          else db.exec("UPDATE lab_storage SET mode='archived'");
        }
        if (legacyReceipt !== undefined)
          check(
            legacyReceipt === retainedDigest(db),
            "lab_archive_legacy_changed",
          );
        verifyRegistry(registry, j, audit(j));
      }
    }
    return { id: j.id, games: rows.length, fingerprint, ...file };
  });
  if (expect !== undefined) {
    db.exec("VACUUM");
    check(
      db.prepare("PRAGMA quick_check").get().quick_check === "ok",
      "lab_sqlite_integrity",
    );
    verifyRegistry(registry, j, audit(j));
    if (legacyReceipt !== undefined)
      check(legacyReceipt === retainedDigest(db), "lab_archive_legacy_changed");
    if (preview.file) unlinkSync(runtime(j).file);
  }
  return { ...preview, archived: !partial && expect !== undefined };
}

function diagnosisPending(dir) {
  const file = join(dir, "diagnostics.sqlite");
  if (!existsSync(file)) return false;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='investigations'",
        )
        .get()
    )
      return true;
    const rows = db.prepare("SELECT state,folder FROM investigations").all();
    return (
      !rows.length ||
      rows.some(
        (r) =>
          r.state !== "cleaned" ||
          !/^[0-9a-f-]{36}$/.test(r.folder) ||
          existsSync(join(dir, "diagnostics", r.folder, "trace.jsonl.gz")),
      )
    );
  } finally {
    db.close();
  }
}

// Only registered jobs opt in. Never infer eligibility from
// the age of a directory, the existence of a result, or the absence of a worker.
function checkDirectory(dir, parent) {
  check(
    dirname(resolve(dir)) === resolve(parent) &&
      /^job-[a-zA-Z0-9]+$/.test(basename(dir)) &&
      !lstatSync(dir).isSymbolicLink() &&
      lstatSync(join(dir, "lab.sqlite")).isFile() &&
      lstatSync(join(dir, "lab.sqlite")).nlink === 1,
    "lab_archive_directory",
  );
}

function withEvidence(fn) {
  check(
    root === primary && !process.env.NETGRID_LAB_TEST_DIR,
    "lab_archive_primary_required",
  );
  const dirs = workDirectories();
  const db = new DatabaseSync(
    join(primary, "data/local/ai-selfplay-evidence.sqlite"),
    { readOnly: true, timeout: 15000 },
  );
  try {
    const lock = new DatabaseSync(join(home, "diagnostic-lock.sqlite"));
    try {
      lock.exec("BEGIN IMMEDIATE");
      db.exec("BEGIN");
      return fn(db, dirs.jobs.Selfplay);
    } finally {
      lock.close();
    }
  } finally {
    db.close();
  }
}

export function archiveCommand(j, expect, legacyReceipt) {
  return withEvidence((db, parent) => {
    checkDirectory(j.dir, parent);
    return archive(j, db, expect, legacyReceipt);
  });
}

export function archiveDue(q, registry, parent, synced = new Set()) {
  const result = { completed: [], errors: [] };
  if (
    !registry
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='deck_performance_lab'",
      )
      .get()
  )
    return result;
  const pending = q
    .prepare(
      `SELECT a.id,a.games,j.hash,j.dir FROM lab_archive_queue a
    JOIN jobs j ON j.id=a.id WHERE a.archived_at IS NULL`,
    )
    .all();
  if (!pending.length) return result;
  // Only fully verified slots from the synchronized stage can be condensed.
  const imported = new Map(
    registry
      .prepare(
        "SELECT job,plan_hash,count(*) n FROM deck_performance_lab GROUP BY job,plan_hash",
      )
      .all()
      .map((r) => [r.job + "/" + r.plan_hash, r.n]),
  );
  for (const { id, games, hash, dir } of pending) {
    const count = imported.get(id + "/" + hash);
    if (!count || (count !== games && !synced.has(id))) continue;
    let j;
    try {
      checkDirectory(dir, parent);
      j = job(q, id);
      check(j.dir === dir && j.hash === hash, "lab_job_changed");
      const s = status(j);
      if (
        synced.has(id) &&
        ["stage", "review"].includes(s.state) &&
        s.storage === "session" &&
        !s.error &&
        count === s.verified &&
        !diagnosisPending(dir)
      ) {
        const { fingerprint } = archive(
          j,
          registry,
          undefined,
          undefined,
          true,
        );
        archive(j, registry, fingerprint, undefined, true);
        q.prepare("UPDATE lab_archive_queue SET error=NULL WHERE id=?").run(id);
        continue;
      }
      if (
        count !== games ||
        s.state !== "completed" ||
        s.error ||
        (s.failures && !["session", "archived"].includes(s.storage)) ||
        diagnosisPending(dir)
      )
        continue;
      if (s.storage === "archived" && !existsSync(join(dir, "game.mjs"))) {
        // A previous run finished the file operation before recording its receipt.
        const rows = audit(j);
        verifyRegistry(registry, j, rows);
      } else {
        const { fingerprint } = archive(j, registry);
        archive(j, registry, fingerprint);
      }
      q.prepare(
        "UPDATE lab_archive_queue SET archived_at=?,error=NULL WHERE id=?",
      ).run(new Date().toISOString(), id);
      result.completed.push(id);
    } catch (e) {
      const error = e.code || e.message;
      q.prepare("UPDATE lab_archive_queue SET error=? WHERE id=?").run(
        error,
        id,
      );
      result.errors.push({ id, error });
    } finally {
      j?.db.close();
    }
  }
  return result;
}

export function archiveAfterSync(q, synced) {
  if (
    !hasArchiveQueue(q) ||
    !q
      .prepare("SELECT 1 FROM lab_archive_queue WHERE archived_at IS NULL")
      .get()
  )
    return;
  return withEvidence((db, parent) => archiveDue(q, db, parent, synced));
}
