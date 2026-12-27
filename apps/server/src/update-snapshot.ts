import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";
import { getPlayerView, hashState } from "@netgrid/engine";
import {
  SqliteMatchStorage,
  inspectSqliteUpdateReadiness,
  openSqliteAccountDatabase,
} from "./storage-sqlite";
import type { StoredMatch } from "./multiplayer";

const terminal = new Set(["cancelled", "abandoned", "finished", "forfeited"]);

function fingerprint(db: DatabaseSync) {
  const digest = createHash("sha256");
  for (const name of [
    "accounts",
    "account_decks",
    "account_ui_preferences",
    "account_match_start_preferences",
    "account_invites",
    "account_registration_invites",
    "account_verified_emails",
    "account_password_credentials",
    "account_credentials",
    "account_sessions",
    "account_reset_tokens",
    "account_match_participants",
  ]) {
    digest.update(name);
    for (const row of db
      .prepare("SELECT * FROM " + name + " ORDER BY rowid")
      .iterate())
      digest.update(JSON.stringify(row));
  }
  return digest.digest("hex");
}

// The final probes see the same offline database. Initial checks may run
// while players are active. Never migrate the live file during a probe.
export async function inspectUpdateCopy(path: string) {
  const dir = mkdtempSync(join(tmpdir(), "netgrid-update-"));
  const dbPath = join(dir, "test.sqlite");
  try {
    const source = new DatabaseSync(path, { readOnly: true, timeout: 10000 });
    try {
      await backup(source, dbPath);
    } finally {
      source.close();
    }
    const storage = new SqliteMatchStorage({ dbPath, backupDir: dir });
    try {
      // Exercise the same supported account migrations as a real startup.
      openSqliteAccountDatabase({ dbPath, backupDir: dir }).close();
      inspectSqliteUpdateReadiness(dbPath); // validate offline copy separately from recovery inventory
      const db = new DatabaseSync(dbPath, { readOnly: true });
      try {
        if (db.prepare("PRAGMA foreign_key_check").get())
          throw Error("foreign_key_check");
        const matches = [];
        const bindings = createHash("sha256");
        for (const row of storage.performanceInventory()) {
          if (terminal.has(row.status)) continue;
          const record = await storage.load(row.id);
          if (
            !record ||
            record.match.status !== row.status ||
            record.match.matchId !== row.id ||
            (row.status === "active" && !record.gameState)
          )
            throw Error("update_record_invalid");
          bindings.update(
            JSON.stringify([
              row.id,
              record.sessions,
              record.tokens,
              record.pendingUndo,
              record.startLobby,
              record.privateSealedSolo ?? record.privateDeckSnapshots,
              record.match.playerClock,
              record.match.matchInterruption,
              record.match.lastStorageResumeAt,
              record.match.matchResumePending,
              record.match.matchPauseRequest,
              record.match.matchDecisionActivity,
              record.match.humanAiOfflineSince,
              record.match.humanAiHideAt,
              record.match.humanAiExpireAt,
              record.match.settings,
              record.undoSnapshots,
              record.actionReceipts,
            ]),
          );
          const state = record.gameState;
          const compatible =
            (state ? hashState(state) : null) === row.hash &&
            (state?.stateVersion ?? null) === row.version;
          if (compatible && state) {
            getPlayerView(state, "runner");
            getPlayerView(state, "corp");
          }
          matches.push({
            id: row.id,
            status: row.status,
            version: row.version,
            matchVersion: record.match.matchVersion,
            mode: record.match.mode,
            compatible,
            state: row.hash,
          });
        }
        const recoveryCount = (db.prepare("SELECT count(*) AS count FROM matches WHERE status NOT IN ('finished','forfeited','cancelled','abandoned')").get() as {count:number}).count;
        if (matches.length !== recoveryCount)
          throw Error("update_inventory_invalid");
        return {
          players: fingerprint(db),
          bindings: bindings.digest("hex"),
          matches,
        };
      } finally {
        db.close();
      }
    } finally {
      storage.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Offline only, after the administrator has confirmed these exact revisions.
// No player is credited with a win, a resignation or a game action.
export function cancelIncompatible(
  path: string,
  entries: { id: string; matchVersion: number; state: string | null }[],
) {
  const db = new DatabaseSync(path, { timeout: 10000 });
  try {
    db.exec("BEGIN IMMEDIATE");
    const now = new Date().toISOString();
    for (const entry of entries) {
      const row = db
        .prepare(
          "SELECT status,record_json FROM matches WHERE match_id=? AND match_version=? AND state_hash IS ?",
        )
        .get(entry.id, entry.matchVersion, entry.state);
      if (!row || terminal.has(String(row.status)))
        throw Error("update_match_changed");
      const record = JSON.parse(String(row.record_json)) as StoredMatch;
      record.match.status = "cancelled";
      record.match.updatedAt = now;
      record.match.matchVersion++;
      delete record.pendingUndo;
      if (record.startLobby) delete record.startLobby.countdownEndsAt;
      for (const token of record.tokens) token.revokedAt ??= now;
      for (const session of record.sessions) session.connected = false;
      db.prepare(
        "UPDATE matches SET status='cancelled', match_version=match_version+1, updated_at=?, record_json=? WHERE match_id=?",
      ).run(now, JSON.stringify(record), entry.id);
      db.prepare(
        "UPDATE tokens SET revoked_at=? WHERE match_id=? AND revoked_at IS NULL",
      ).run(now, entry.id);
      db.prepare("UPDATE sessions SET connected=0 WHERE match_id=?").run(
        entry.id,
      );
      db.prepare("DELETE FROM pending_undo WHERE match_id=?").run(entry.id);
      db.prepare(
        "UPDATE start_lobbies SET start_lobby_json=json_remove(start_lobby_json,'$.countdownEndsAt') WHERE match_id=?",
      ).run(entry.id);
    }
    db.exec("COMMIT");
  } finally {
    db.close();
  }
}

// No state, journal or player action is rewritten during a normal switch.
// Shift the origin of running clocks, keeping previously charged time intact.
export function resumeClocks(
  path: string,
  from: number,
  server: "live" | "restarted",
  now = Date.now(),
) {
  if (!Number.isSafeInteger(from) || from <= 0 || from > now)
    throw Error("update_pause_invalid");
  const db = new DatabaseSync(path, { timeout: 10000 });
  try {
    db.exec("BEGIN IMMEDIATE");
    const previous = db
      .prepare(
        "SELECT value FROM storage_meta WHERE key='last_web_update_pause'",
      )
      .get();
    if (previous?.value === String(from)) {
      db.exec("ROLLBACK");
      return;
    }
    db.prepare(
      "INSERT OR REPLACE INTO storage_meta(key,value,updated_at) VALUES ('last_web_update_pause',?,?)",
    ).run(String(from), new Date(now).toISOString());
    if (server === "restarted")
      db.exec("UPDATE sessions SET connected=0 WHERE connected=1");
    for (const row of db
      .prepare(
        "SELECT match_id,record_json FROM matches WHERE status IN ('active','countdown')",
      )
      .all()) {
      const record = JSON.parse(String(row.record_json)) as StoredMatch;
      if (server === "restarted")
        for (const session of record.sessions) session.connected = false;
      const clock = record.match.playerClock;
      const activity = clock?.activity;
      const delta = now - from;
      if (activity) {
        activity.startedAtMs += delta;
        if (activity.pausedAtMs !== undefined) activity.pausedAtMs += delta;
      }
      if (clock?.visibilityExpiresAtMs !== undefined)
        clock.visibilityExpiresAtMs += delta;
      const lobby = record.startLobby;
      if (lobby?.countdownEndsAt) {
        if (lobby.countdownStartedAt)
          lobby.countdownStartedAt = new Date(
            Date.parse(lobby.countdownStartedAt) + delta,
          ).toISOString();
        lobby.countdownEndsAt = new Date(
          Date.parse(lobby.countdownEndsAt) + delta,
        ).toISOString();
        db.prepare(
          "UPDATE start_lobbies SET start_lobby_json=? WHERE match_id=?",
        ).run(JSON.stringify(lobby), row.match_id!);
      }
      db.prepare("UPDATE matches SET record_json=? WHERE match_id=?").run(
        JSON.stringify(record),
        row.match_id!,
      );
    }
    db.exec("COMMIT");
  } finally {
    db.close();
  }
}
