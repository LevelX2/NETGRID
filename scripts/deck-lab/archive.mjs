import { existsSync, lstatSync, readFileSync, unlinkSync } from "node:fs";
import { join, dirname, basename, resolve } from "node:path";
import { workDirectories } from "../netgrid-work.mjs";
import { DatabaseSync } from "node:sqlite";
import { readPerformanceTurns } from "../../packages/ai/src/deck-performance-local.ts";
import { check, digest, primary } from "./plan.mjs";
import { intervals } from "./stalls.mjs";
import {
  archiveBinding,
  audit,
  home,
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
  for (const { sample, game, checksum, g, metrics } of rows) {
    const row = get.get(sample);
    const { players, turns, pauses, ...result } = g;
    check(
      row &&
        row.job === j.id &&
        row.plan_hash === j.hash &&
        row.id === game &&
        row.source === "simulation" &&
        row.purpose === j.p.cfg.purpose &&
        row.revision === j.p.cfg.revision &&
        row.build_number === j.p.buildNumber &&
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

// Only newly materialized, error-free selfplay is eligible. A crash after
// commit leaves a valid archive and at worst an extra, hash-bound worker.
export function archive(j, registry, backup, expect) {
  const { db } = j;
  const preview = tx(db, () => {
    const s = status(j),
      mode = storageMode(db);
    check(
      ["slim", "archived"].includes(mode) &&
        j.p.cfg.purpose === "selfplay" &&
        s.state === "completed" &&
        !s.error &&
        !s.failures &&
        !s.failed &&
        !s.open &&
        s.verified === s.attempts &&
        s.verified === j.p.size * j.p.cfg.stages.at(-1) &&
        !db.prepare("SELECT 1 FROM attempts WHERE ended IS NULL").get() &&
        !existsSync(join(j.dir, "diagnostics.sqlite")) &&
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
    verifyRegistry(backup, j, rows);
    const fingerprint = digest([
      j.id,
      j.dir,
      j.hash,
      j.package,
      rows.map((r) => [r.game, r.checksum, r.metrics]),
    ]);
    const file = runtime(j);
    if (expect !== undefined) {
      check(expect === fingerprint, "lab_archive_changed");
      if (mode !== "archived") {
        const save = db.prepare(
          "UPDATE deck_performance_games SET turns=? WHERE id=? AND sample=?",
        );
        for (const row of rows) {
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
        db.exec("UPDATE lab_storage SET mode='archived'");
        verifyRegistry(registry, j, audit(j));
      }
    }
    return { id: j.id, games: rows.length, fingerprint, ...file };
  });
  if (expect !== undefined) {
    unlinkSync(runtime(j).file);
    db.exec("VACUUM");
  }
  return { ...preview, archived: expect !== undefined };
}

export function archiveCommand(j, expect) {
  check(!process.env.NETGRID_LAB_TEST_DIR, "lab_test_no_central_access");
  const dirs = workDirectories();
  check(
    dirname(resolve(j.dir)) === resolve(dirs.jobs.Selfplay) &&
      /^job-[a-zA-Z0-9]+$/.test(basename(j.dir)) &&
      !lstatSync(j.dir).isSymbolicLink(),
    "lab_archive_directory",
  );
  const db = new DatabaseSync(
    join(primary, "data/local/ai-selfplay-evidence.sqlite"),
    { readOnly: true, timeout: 15000 },
  );
  try {
    const lock = new DatabaseSync(join(home, "diagnostic-lock.sqlite"));
    try {
      lock.exec("BEGIN IMMEDIATE");
      db.exec("BEGIN");
      const backup = new DatabaseSync(
        join(dirs.backups.aiEvidence, "deck-lab-rolling.sqlite"),
        { readOnly: true, timeout: 15000 },
      );
      try {
        backup.exec("BEGIN");
        return archive(j, db, backup, expect);
      } finally {
        backup.close();
      }
    } finally {
      lock.close();
    }
  } finally {
    db.close();
  }
}
