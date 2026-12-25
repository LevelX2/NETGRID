import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import type { PublicGameEvent } from "@netgrid/shared";
import { advancePublicEventHistory, initialPublicEventHistory, isStoredPublicEventHistory } from "./public-event-history";

type EventRow = { eventId: number; eventIndex: number; payload: string; history: string };
function rows(db: DatabaseSync, matchId: string) {
  return db.prepare(`SELECT event_id AS eventId, event_index AS eventIndex,
    public_payload_json AS payload, history_json AS history FROM events
    WHERE match_id=? ORDER BY event_index`).all(matchId) as EventRow[];
}
function fingerprint(db: DatabaseSync, matchId: string, events: EventRow[]) {
  const head = db.prepare(`SELECT m.*, g.game_state_json FROM matches m
    JOIN game_states g USING(match_id) WHERE match_id=?`).get(matchId);
  if (!head) throw Error(`history_repair_match_missing:${matchId}`);
  return createHash("sha256").update(JSON.stringify([head, events])).digest("hex");
}
function plan(db: DatabaseSync, matchId: string) {
  const events = rows(db, matchId);
  let current = initialPublicEventHistory();
  let legacyRunCount = 0;
  const updates: { row: EventRow; history: string }[] = [];
  for (const [index, row] of events.entries()) {
    if (row.eventIndex !== index) throw Error(`history_repair_event_gap:${matchId}:${index}`);
    const event = JSON.parse(row.payload) as PublicGameEvent;
    const history: unknown = JSON.parse(row.history);
    if (!isStoredPublicEventHistory(history, index))
      throw Error(`history_repair_invalid_prefix:${matchId}:${index}`);
    const next = advancePublicEventHistory(current, event);
    const canonical = next.stored;
    const legacy = { ...canonical, before: { ...current, successfulRunCount: legacyRunCount } };
    // This is an explicit repair of the old first-access counting contract,
    // not a general repair or an automatic read-time compatibility path.
    if (JSON.stringify(history) !== JSON.stringify(canonical) &&
        JSON.stringify(history) !== JSON.stringify(legacy))
      throw Error(`history_repair_unrecognized_drift:${matchId}:${index}`);
    const serialized = JSON.stringify(canonical);
    if (JSON.stringify(history) !== serialized) updates.push({ row, history: serialized });
    current = next.after;
    legacyRunCount += Number(event.type === "access_card" && event.publicPayload.accessIndex === 0);
  }
  if (!events.length) throw Error(`history_repair_events_missing:${matchId}`);
  return { matchId, fingerprint: fingerprint(db, matchId, events), updates };
}

/** Without backupPath this only previews. Writes replace derived history_json
 * for explicitly selected matches; source events and game states never change. */
export async function repairLegacyPublicEventHistory(input: {
  databasePath: string;
  matchIds: readonly string[];
  backupPath?: string;
}) {
  if (!input.matchIds.length || new Set(input.matchIds).size !== input.matchIds.length)
    throw Error("history_repair_match_selection_invalid");
  const databasePath = resolve(input.databasePath);
  const backupPath = input.backupPath && resolve(input.backupPath);
  if (backupPath && (backupPath === databasePath || existsSync(backupPath)))
    throw Error("history_repair_backup_must_be_new");
  const db = new DatabaseSync(databasePath, { readOnly: !backupPath });
  db.exec("PRAGMA busy_timeout=15000");
  try {
    const plans = input.matchIds.map(matchId => plan(db, matchId));
    const changed = plans.some(p => p.updates.length);
    if (backupPath && changed) {
      mkdirSync(dirname(backupPath), { recursive: true });
      await backup(db, backupPath);
      db.exec("BEGIN IMMEDIATE");
      try {
        const update = db.prepare(`UPDATE events SET history_json=?
          WHERE match_id=? AND event_id=? AND history_json=?`);
        for (const item of plans) {
          if (fingerprint(db, item.matchId, rows(db, item.matchId)) !== item.fingerprint)
            throw Error(`history_repair_concurrent_change:${item.matchId}`);
          for (const change of item.updates) {
            if (update.run(change.history, item.matchId, change.row.eventId, change.row.history).changes !== 1)
              throw Error(`history_repair_write_conflict:${item.matchId}`);
          }
          if (plan(db, item.matchId).updates.length)
            throw Error(`history_repair_postcondition_failed:${item.matchId}`);
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
    return {
      written: !!backupPath && changed,
      ...(backupPath && changed ? { backupPath } : {}),
      matches: plans.map(p => ({ matchId: p.matchId, changedRows: p.updates.length, sourceFingerprint: p.fingerprint })),
    };
  } finally { db.close(); }
}
