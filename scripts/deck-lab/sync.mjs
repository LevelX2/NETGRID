import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";
import { rollBackup } from "./rolling-backup.mjs";
import { workDirectories } from "../netgrid-work.mjs";
import { check, digest, primary } from "./plan.mjs";
import { archiveAfterSync, verifyRegistry } from "./archive.mjs";
import { audit, job, status, tx, home, appendVerified } from "./store.mjs";
import {
  measurementVersion,
  standardPerformanceDeck,
  sides,
} from "../../packages/ai/src/deck-performance.ts";
import {
  performanceBatch,
  readPerformanceTurns,
} from "../../packages/ai/src/deck-performance-local.ts";
import {
  checkedReferences,
  exportPerformance,
} from "../../packages/ai/src/deck-performance-transfer.ts";

// Read a consistent snapshot per job. A retry or a later stage can only add
// observations. A failed slot never becomes a loss or a synthetic replacement.
export function reviewedJobs(q, ids) {
  const archived = [],
    batches = [],
    skipped = [];
  for (const id of ids) {
    const j = job(q, id, true);
    try {
      j.db.exec("BEGIN");
      const s = status(j);
      if (
        !["completed", "stage", "review"].includes(s.state) ||
        !["selfplay", "reference"].includes(j.p.cfg.purpose)
      ) {
        skipped.push({ id, state: s.state, purpose: j.p.cfg.purpose });
        continue;
      }
      check(
        !s.open &&
          !s.inFlight &&
          (s.state === "review" ? s.failed > 0 : s.failed === 0),
        "lab_unfinished",
      );
      const sealed = s.storage === "archived";
      if (
        (!sealed && s.storage !== "session") ||
        existsSync(join(j.dir, "game.mjs"))
      )
        check(
          digest(readFileSync(join(j.dir, "game.mjs"))) === j.package,
          "lab_runtime_changed",
        );
      check(
        j.db.prepare("PRAGMA quick_check").get().quick_check === "ok",
        "lab_sqlite_integrity",
      );
      check(
        !j.db
          .prepare(
            `SELECT 1 FROM cases c WHERE c.state='failed' AND NOT EXISTS
        (SELECT 1 FROM attempts a WHERE a.n=c.n AND a.error IS NOT NULL AND a.ended IS NOT NULL)`,
          )
          .get(),
        "lab_failure_evidence_missing",
      );
      const rows = audit(j);
      check(
        rows.length === s.verified && s.verified + s.failed === s.stageTarget,
        "lab_incomplete_audit",
      );
      const confirmed = rows.filter(({ g }) => g.pauses);
      if (confirmed.length)
        archived.push({ id, hash: j.hash, p: j.p, rows: confirmed });
      if (sealed) continue;
      batches.push({
        id,
        planHash: j.hash,
        p: j.p,
        failed: s.failed,
        error: s.error,
        rows: rows.filter(({ g }) => !g.pauses),
      });
    } finally {
      j.db.close();
    }
  }
  return { batches, skipped, archived };
}

function hasLedger(db) {
  return !!db
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='deck_performance_lab'",
    )
    .get();
}

// Only this positive selection may travel. It survives retries and release
// builds even when a historical job is no longer in the active queue.
export function syncReviewed(db, batches) {
  return tx(db, () =>
    performanceBatch(db, (append) => {
      db.exec(`CREATE TABLE IF NOT EXISTS deck_performance_lab(
      sample TEXT PRIMARY KEY, game TEXT UNIQUE NOT NULL REFERENCES deck_performance_games(id),
      job TEXT NOT NULL, plan_hash TEXT NOT NULL, checksum TEXT NOT NULL
    ) STRICT`);
      const mark = db.prepare(
        "INSERT INTO deck_performance_lab VALUES(?,?,?,?,?) ON CONFLICT(sample) DO NOTHING",
      );
      const prior = db.prepare(
        "SELECT checksum FROM deck_performance_lab WHERE sample=?",
      );
      const binding = db.prepare(
        "SELECT sample FROM deck_performance_games WHERE id=?",
      );
      return batches.map(({ id, planHash, p, rows, failed }) => {
        const result = appendVerified(db, append, p, rows);
        let selected = 0;
        for (const row of rows) {
          const stored = binding.get(row.game);
          check(stored && stored.sample === row.sample, "lab_registry_binding");
          selected += Number(
            mark.run(row.sample, row.game, id, planHash, row.checksum).changes,
          );
          check(
            prior.get(row.sample).checksum === row.checksum,
            "lab_sample_conflict",
          );
        }
        return { id, verified: rows.length, failed, ...result, selected };
      });
    }),
  );
}

// Use the existing closed, portable reference format. Never export the
// mixed registry through exportPerformance, even with a purpose filter.
export function releaseSelection(db) {
  const packets = [];
  let stale = 0,
    skipped = 0;
  if (!hasLedger(db)) return { packets, stale: 0, skipped: 0, count: 0 };
  let batch = [],
    count = 0;
  function flush() {
    if (!batch.length) return;
    const temp = new DatabaseSync(":memory:");
    try {
      performanceBatch(
        temp,
        (append) => {
          for (const [game, origin] of batch)
            check(append(game, origin), "lab_export_duplicate");
        },
        true,
      );
      const packet = exportPerformance(temp, "dot", null, 1000);
      check(packet.count === batch.length, "lab_export_count");
      checkedReferences([packet]);
      packets.push(packet);
      count += batch.length;
      batch = [];
    } finally {
      temp.close();
    }
  }
  const rows =
    db.prepare(`SELECT l.job,l.checksum,g.source,g.purpose,g.revision,b.build_number,g.result,g.players,g.turns,g.metrics
    FROM deck_performance_lab l LEFT JOIN deck_performance_games g ON g.id=l.game AND g.sample=l.sample
    LEFT JOIN deck_performance_builds b ON b.revision=g.revision ORDER BY l.rowid`);
  for (const row of rows.iterate()) {
    check(
      row.source === "simulation" &&
        ["selfplay", "reference"].includes(row.purpose) &&
        row.build_number,
      "lab_export_origin",
    );
    const result = JSON.parse(row.result),
      players = JSON.parse(row.players),
      stored = JSON.parse(row.turns);
    if (stored?.storage === "lab-summary-1") {
      check(
        row.purpose === "selfplay" &&
          result.status === "finished" &&
          result.replayOk === null &&
          stored.checksum === row.checksum &&
          stored.binding ===
            digest([result, players, JSON.parse(row.metrics), row.checksum]),
        "lab_measurement_changed",
      );
      skipped++;
      continue;
    }
    const turns = readPerformanceTurns(row.turns);
    check(
      digest([result, players, turns]) === row.checksum,
      "lab_measurement_changed",
    );
    if (stored?.localOnly)
      check(
        row.purpose === "selfplay" &&
          result.replayOk === null &&
          stored.binding ===
            digest([result, players, JSON.parse(row.metrics), row.checksum]),
        "lab_measurement_changed",
      );
    if (row.purpose === "selfplay" && result.replayOk === null) {
      skipped++;
      continue;
    }
    check(
      result.status === "finished" &&
        result.replayOk === true &&
        sides.every((s) => players[s].controller === "ai"),
      "lab_export_game",
    );
    if (
      result.version !== measurementVersion ||
      !sides.every((s) => {
        const p = players[s];
        return (
          standardPerformanceDeck(p.deckId, s, p.listHash)?.version ===
          p.deckVersion
        );
      })
    ) {
      stale++;
      continue;
    }
    if (!sides.every((s) => turns.some((t) => t.side === s))) {
      skipped++;
      continue;
    }
    batch.push([
      { ...result, players, turns },
      {
        source: "simulation",
        purpose: "reference",
        revision: row.revision,
        buildNumber: row.build_number,
      },
    ]);
    if (batch.length === 1000) flush();
  }
  flush();
  return { packets, count, stale, skipped };
}

export async function synchronize(q, ids, { publish = false } = {}) {
  check(!process.env.NETGRID_LAB_TEST_DIR, "lab_test_no_central_access");
  const { batches, skipped, archived } = reviewedJobs(q, ids);
  const target = join(primary, "data/local/ai-selfplay-evidence.sqlite");
  check(existsSync(target), "lab_registry_missing");
  const db = new DatabaseSync(target);
  try {
    db.exec("PRAGMA busy_timeout=15000");
    for (const j of archived) verifyRegistry(db, j, j.rows);
    const known =
      hasLedger(db) &&
      db.prepare(
        "SELECT l.checksum FROM deck_performance_lab l JOIN deck_performance_games g ON g.id=l.game AND g.sample=l.sample WHERE l.sample=?",
      );
    const pending = batches.filter((b) =>
      b.rows.some(
        (r) => !known || known.get(r.sample)?.checksum !== r.checksum,
      ),
    );
    let copy;
    if (pending.length) {
      copy = await rollBackup(db, workDirectories().backups.aiEvidence);
    }
    const results = pending.length ? syncReviewed(db, pending) : [];
    for (const { id, error } of batches) {
      if (!error?.startsWith("lab_sync:")) continue;
      const current = job(q, id);
      try {
        current.db
          .prepare("UPDATE run SET error=NULL WHERE error GLOB 'lab_sync:*'")
          .run();
      } finally {
        current.db.close();
      }
    }
    const summary = {
      results,
      unchanged: batches.filter((b) => !pending.includes(b)).map((b) => b.id),
      archived: archived.map((j) => j.id),
      skippedJobs: skipped,
      backup: copy,
      automaticArchive: archiveAfterSync(
        q,
        new Set(batches.filter((b) => b.rows.length).map((b) => b.id)),
      ),
    };
    if (!publish) return summary;
    const { packets, ...stats } = releaseSelection(db);
    if (!packets.length) return { ...summary, ...stats };
    const bytes = gzipSync(JSON.stringify(packets));
    const hash = digest(bytes);
    const dir = join(home, "releases");
    mkdirSync(dir, { recursive: true });
    const path = join(dir, hash + ".json.gz");
    if (!existsSync(path)) writeFileSync(path, bytes, { flag: "wx" });
    check(digest(readFileSync(path)) === hash, "lab_export_changed");
    return { ...summary, ...stats, hash };
  } finally {
    db.close();
  }
}
