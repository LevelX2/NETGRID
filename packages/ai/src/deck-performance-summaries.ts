import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { DeckPerformanceProfile, Side } from "@netgrid/shared";
import { isStandardDeckId } from "./deck-performance";
import { summarize, type Measurement } from "./deck-performance-profiles";

export const performanceFingerprint = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

export const privateId = (id: string) =>
  "private-" + performanceFingerprint(id);

export function performanceDeckKey(
  side: Side,
  id: string,
  hash: string,
  version?: string | null,
) {
  // File and account decks follow the exact list, including its portable VPS ID.
  if (isStandardDeckId(id, side))
    return JSON.stringify([side, id, hash, version]);
  const alias = /^private-[0-9a-f]{64}$/.test(id) ? id : privateId(id);
  return JSON.stringify([side, alias, hash]);
}

export function deckSummaries(
  db: DatabaseSync,
  selection: {
    side: Side;
    id: string;
    listHash: string;
    version?: string;
  },
): DeckPerformanceProfile[] {
  const { side, id, listHash, version } = selection;
  const row = db
    .prepare("SELECT profiles FROM deck_performance_summaries WHERE deck_key=?")
    .get(performanceDeckKey(side, id, listHash, version));
  return row ? JSON.parse(String(row.profiles)) : [];
}

// The registry is append-only. A durable queue also tracks appends by other
// processes. A corrected measurement can displace a different (v2) sample.
export function ensureSummaryTables(db: DatabaseSync) {
  if (
    db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_summaries'",
      )
      .get()
  )
    return;
  db.exec(`
    CREATE TABLE deck_performance_summaries(
      deck_key TEXT PRIMARY KEY, profiles TEXT NOT NULL CHECK(json_valid(profiles))
    ) STRICT;
    CREATE TABLE deck_performance_pending(sample TEXT PRIMARY KEY) STRICT;
    CREATE TABLE deck_performance_members(
      sample TEXT NOT NULL, side TEXT NOT NULL, deck_key TEXT NOT NULL, id TEXT NOT NULL,
      version INTEGER NOT NULL, recorded_at TEXT NOT NULL, controller TEXT NOT NULL,
      opponent_list_hash TEXT NOT NULL, points INTEGER NOT NULL, turns INTEGER NOT NULL,
      economy REAL, throughput REAL NOT NULL, tempo INTEGER, flow REAL,
      PRIMARY KEY(sample,side)
    ) STRICT;
    CREATE INDEX deck_performance_members_key ON deck_performance_members(
      deck_key,version DESC,recorded_at DESC,id);
    INSERT INTO deck_performance_pending SELECT DISTINCT sample FROM deck_performance_games
      WHERE result->>'$.version' IN (2,3);
    CREATE TRIGGER deck_performance_enqueue AFTER INSERT ON deck_performance_games
    WHEN NEW.result->>'$.version' IN (2,3) AND NEW.result->>'$.status'='finished'
    BEGIN
      INSERT INTO deck_performance_pending VALUES(NEW.sample) ON CONFLICT DO NOTHING;
      INSERT INTO deck_performance_pending
        SELECT sample FROM deck_performance_games
        WHERE NEW.result->>'$.version'=3 AND result->>'$.version'=2
          AND result->>'$.matchId'=NEW.result->>'$.matchId'
          AND result->>'$.finalHash'=NEW.result->>'$.finalHash'
        ON CONFLICT DO NOTHING;
    END;
  `);
}

// Must run inside the writer transaction. Resolve repeats and reference
// priority by sample first, then rebuild each affected deck just once.
export function refreshDeckSummaries(db: DatabaseSync) {
  if (!db.isTransaction) throw Error("performance_transaction_required");
  ensureSummaryTables(db);
  const pending = db
    .prepare("SELECT sample FROM deck_performance_pending")
    .all() as { sample: string }[];
  if (!pending.length) return 0;
  const changed = new Set<string>();
  const select = db.prepare(`
    SELECT s.id,s.side,s.deck_id,s.deck_version,s.list_hash,s.controller,
           s.opponent_list_hash,s.points,s.turns,s.economy,s.throughput,s.tempo,s.flow,
           s.recorded_at,s.version
    FROM deck_performance_samples s
    JOIN deck_performance_games g ON g.id=s.id
    WHERE s.sample=?
      AND NOT EXISTS (SELECT 1 FROM deck_performance_builds b WHERE b.revision=s.revision AND b.excluded=1)
      AND s.controller IN ('ai','human') AND s.opponent_controller IN ('ai','human')
      AND s.version IN (2,3) AND (s.version=3 OR NOT EXISTS (
        SELECT 1 FROM deck_performance_games n
        WHERE n.result->>'$.matchId'=g.result->>'$.matchId'
          AND n.result->>'$.finalHash'=g.result->>'$.finalHash'
          AND n.result->>'$.seed'=s.seed AND n.source=s.source AND n.revision=s.revision
          AND n.purpose=s.purpose AND n.result->>'$.status'='finished'
          AND n.result->>'$.version'=3
      ))
  `);
  const previous = db.prepare(
    "SELECT side,id,deck_key FROM deck_performance_members WHERE sample=?",
  );
  const remove = db.prepare(
    "DELETE FROM deck_performance_members WHERE sample=? AND side=?",
  );
  const add = db.prepare(`INSERT INTO deck_performance_members
    (sample,side,deck_key,id,version,recorded_at,controller,opponent_list_hash,points,turns,economy,throughput,tempo,flow)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const { sample } of pending) {
    const rows = select.all(sample) as unknown as (Measurement & {
      id: string;
      side: Side;
      deck_id: string;
      list_hash: string;
      deck_version: string | null;
      version: number;
      recorded_at: string;
    })[];
    const old = previous.all(sample) as {
      side: Side;
      id: string;
      deck_key: string;
    }[];
    for (const member of old) {
      if (rows.some((r) => r.side === member.side && r.id === member.id))
        continue;
      changed.add(member.deck_key);
      remove.run(sample, member.side);
    }
    for (const r of rows) {
      if (old.some((m) => m.side === r.side && m.id === r.id)) continue;
      const key = performanceDeckKey(
        r.side,
        r.deck_id,
        r.list_hash,
        r.deck_version,
      );
      changed.add(key);
      add.run(
        sample,
        r.side,
        key,
        r.id,
        r.version,
        r.recorded_at,
        r.controller,
        r.opponent_list_hash,
        r.points,
        r.turns,
        r.economy,
        r.throughput,
        r.tempo,
        r.flow,
      );
    }
  }

  const members = db.prepare(`
    SELECT controller,opponent_list_hash,points,turns,economy,throughput,tempo,flow
    FROM deck_performance_members WHERE deck_key=?
    ORDER BY version DESC,recorded_at DESC,id`);
  const update =
    db.prepare(`INSERT INTO deck_performance_summaries(deck_key,profiles) VALUES(?,?)
    ON CONFLICT(deck_key) DO UPDATE SET profiles=excluded.profiles`);
  const clear = db.prepare(
    "DELETE FROM deck_performance_summaries WHERE deck_key=?",
  );
  for (const key of changed) {
    const groups = new Map<Measurement["controller"], Measurement[]>();
    for (const raw of members.iterate(key)) {
      const row = raw as unknown as Measurement;
      if (!groups.has(row.controller)) groups.set(row.controller, []);
      groups.get(row.controller)!.push(row);
    }
    const profiles = [...groups].map(([controller, rows]) => ({
      controller,
      ...summarize(rows),
    }));
    if (profiles.length) update.run(key, JSON.stringify(profiles));
    else clear.run(key);
  }
  db.exec("DELETE FROM deck_performance_pending");
  return changed.size;
}

/** Same selected member rows as the precalculated deck profile, minus every
 * stored representation of the match. The group is aggregated at full precision. */
export function matchDeckComparisonProfiles(
  db: DatabaseSync,
  selection: { side: Side; id: string; listHash: string; version: string },
  matchId: string,
): DeckPerformanceProfile[] {
  const matchIds = [matchId, performanceFingerprint(matchId)] as const;
  const rows = db
    .prepare(
      `
    SELECT m.controller,m.opponent_list_hash,m.points,m.turns,m.economy,m.throughput,m.tempo,m.flow
    FROM deck_performance_members m
    JOIN deck_performance_games g ON g.id=m.id
    WHERE m.deck_key=? AND g.result->>'$.matchId' NOT IN (?,?)
    ORDER BY m.version DESC,m.recorded_at DESC,m.id
  `,
    )
    .iterate(
      performanceDeckKey(
        selection.side,
        selection.id,
        selection.listHash,
        selection.version,
      ),
      ...matchIds,
    );
  const groups = new Map<Measurement["controller"], Measurement[]>();
  for (const raw of rows) {
    const row = raw as unknown as Measurement;
    const group = groups.get(row.controller);
    if (group) group.push(row);
    else groups.set(row.controller, [row]);
  }
  return [...groups].map(([controller, members]) => ({
    controller,
    ...summarize(members, false),
  }));
}
