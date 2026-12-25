import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashState } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";
import { AccountAuthService, TEST_ACCOUNT_PASSWORD_KDF } from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import { AccountMatchStatisticsService } from "./account-statistics";
import { createNetgridHttpServer } from "./http-server";
import { repairLegacyPublicEventHistory } from "./maintenance-public-event-history";
import { MultiplayerService } from "./multiplayer";
import { advancePublicEventHistory, initialPublicEventHistory } from "./public-event-history";
import { SqliteMatchStorage } from "./storage-sqlite";

async function fixture(badIsPublic = true) {
  const dir = await mkdtemp(join(tmpdir(), "netgrid-history-recovery-"));
  const dbPath = join(dir, "matches.sqlite");
  const storage = new SqliteMatchStorage({ dbPath, backupDir: join(dir, "backups") });
  let time = Date.parse("2026-12-25T12:00:00Z");
  const options = { tokenSalt: "isolated-history-recovery", now: () => new Date(time).toISOString() };
  const service = new MultiplayerService(storage, options);
  const bad = await service.createMatch({ hostSide: "corp", humanSide: "corp", playMode: "human_vs_ai", identityKind: "account", seed: "history-repair", isPublic: badIsPublic });
  for (const type of ["resolve_choice", "mandatory_draw"] as const) {
    const view = await service.bootstrap(bad.matchId, bad.hostSide, bad.hostSessionToken);
    if ("error" in view) throw Error(view.error.code);
    const action = view.playerView.legalActions.find(a => a.type === type);
    if (!action) throw Error(`Missing native fixture action: ${type}`);
    const choice = view.playerView.pendingChoice;
    const result = await service.submitAction({
      matchId: bad.matchId, side: bad.hostSide, sessionToken: bad.hostSessionToken,
      actionId: action.actionId, clientKnownMatchVersion: view.matchVersion,
      clientKnownStateVersion: view.playerView.stateVersion, idempotencyKey: `recovery-${type}`,
      ...(type === "resolve_choice" && choice ? { selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [choice.options[0]!.id] } } : {}),
    });
    expect(result.ok).toBe(true);
  }
  const good = await service.createMatch({ hostSide: "corp", humanSide: "corp", playMode: "human_vs_ai", identityKind: "account", seed: "healthy-recovery", isPublic: true });
  const before = (await storage.load(bad.matchId))!;
  const db = new DatabaseSync(dbPath);
  const events = db.prepare("SELECT event_index AS idx, event_id AS id, public_payload_json AS payload FROM events WHERE match_id=? ORDER BY event_index").all(bad.matchId) as { idx: number; id: number; payload: string }[];
  let summary = initialPublicEventHistory(), legacyCount = 0;
  for (const row of events) {
    const event = JSON.parse(row.payload) as PublicGameEvent;
    // Controlled historical public-event model: first access was the old
    // counting boundary. Engine events/state remain native and unchanged.
    if (row.idx === 1) { event.type = "access_card"; event.publicPayload.accessIndex = 0; }
    const next = advancePublicEventHistory(summary, event);
    next.stored.before = { ...summary, successfulRunCount: legacyCount };
    db.prepare("UPDATE events SET public_payload_json=?, history_json=? WHERE match_id=? AND event_id=?")
      .run(JSON.stringify(event), JSON.stringify(next.stored), bad.matchId, row.id);
    legacyCount += Number(event.type === "access_card" && event.publicPayload.accessIndex === 0);
    summary = next.after;
  }
  db.close();
  return { dir, dbPath, storage, options, bad, good, before, advanceTime: (ms: number) => { time += ms; } };
}

describe("saved match history recovery", () => {
  it("previews and explicitly repairs only the known historical derived counters, preserving source and playable state", async () => {
    const f = await fixture();
    try {
      await expect(f.storage.load(f.bad.matchId)).rejects.toMatchObject({ code: "stored_match_invalid" });
      const readSources = () => {
        const db = new DatabaseSync(f.dbPath, { readOnly: true });
        try { return ["matches", "game_states", "engine_events", "sessions", "tokens"].map(table => db.prepare(`SELECT * FROM ${table} WHERE match_id=?`).all(f.bad.matchId))
          .concat([db.prepare("SELECT event_id, public_payload_json FROM events WHERE match_id=? ORDER BY event_index").all(f.bad.matchId)]); }
        finally { db.close(); }
      };
      const original = readSources();
      const preview = await repairLegacyPublicEventHistory({ databasePath: f.dbPath, matchIds: [f.bad.matchId] });
      expect(preview.written).toBe(false);
      expect(preview.matches[0]!.changedRows).toBeGreaterThan(0);
      await expect(f.storage.load(f.bad.matchId)).rejects.toMatchObject({ code: "stored_match_invalid" });
      const backupPath = join(f.dir, "before-repair.sqlite");
      expect(await repairLegacyPublicEventHistory({ databasePath: f.dbPath, matchIds: [f.bad.matchId], backupPath })).toMatchObject({ written: true, backupPath });
      expect(readSources()).toEqual(original);
      const after = (await f.storage.load(f.bad.matchId))!;
      expect(hashState(after.gameState)).toBe(hashState(f.before.gameState));
      expect(after.sessions).toEqual(f.before.sessions);
      expect(after.match).toEqual(f.before.match);
      const backupStorage = new SqliteMatchStorage({ dbPath: backupPath, performanceReadOnly: true });
      try { await expect(backupStorage.load(f.bad.matchId)).rejects.toMatchObject({ code: "stored_match_invalid" }); }
      finally { backupStorage.close(); }
      expect((await repairLegacyPublicEventHistory({ databasePath: f.dbPath, matchIds: [f.bad.matchId] })).matches[0]!.changedRows).toBe(0);
      const service = new MultiplayerService(f.storage, f.options);
      expect(await service.setConnected(f.bad.matchId, "corp", f.bad.hostSessionToken, true)).not.toHaveProperty("error");
      expect(await service.bootstrap(f.bad.matchId, "corp", f.bad.hostSessionToken)).toHaveProperty("playerView");
      expect(hashState((await f.storage.load(f.bad.matchId))!.gameState)).toBe(hashState(f.before.gameState));
      expect((await service.replayMatch(f.bad.matchId)).ok).toBe(true);
      await service.setConnected(f.bad.matchId, "corp", f.bad.hostSessionToken, false);
      f.advanceTime(30_000);
      await service.advanceHumanAiPresence(f.bad.matchId);
      const saved = (await f.storage.load(f.bad.matchId))!;
      expect(saved.match.matchInterruption?.storage).toBe("saved");
      const resumed = await service.resumeAccountMatch({ matchId: f.bad.matchId,
        knownMatchVersion: saved.match.matchVersion, actorSlot: "player_a", ready: async () => true });
      if ("error" in resumed) throw Error(resumed.error.code);
      expect(await service.setConnected(f.bad.matchId, "corp", resumed.actor.sessionToken, true)).not.toHaveProperty("error");
      expect((await f.storage.load(f.bad.matchId))!.match.matchInterruption).toBeUndefined();
      expect(hashState((await f.storage.load(f.bad.matchId))!.gameState)).toBe(hashState(f.before.gameState));
    } finally { f.storage.close(); }
  });

  it("refuses unrelated corrupted history without changing it", async () => {
    const f = await fixture();
    try {
      const db = new DatabaseSync(f.dbPath);
      db.prepare("UPDATE events SET history_json=json_set(history_json,'$.before.actionCount',99) WHERE match_id=? AND event_index=1").run(f.bad.matchId);
      const before = db.prepare("SELECT history_json FROM events WHERE match_id=? ORDER BY event_index").all(f.bad.matchId);
      await expect(repairLegacyPublicEventHistory({ databasePath: f.dbPath, matchIds: [f.bad.matchId], backupPath: join(f.dir, "refused.sqlite") })).rejects.toThrow("history_repair_invalid_prefix");
      expect(db.prepare("SELECT history_json FROM events WHERE match_id=? ORDER BY event_index").all(f.bad.matchId)).toEqual(before);
      db.close();
    } finally { f.storage.close(); }
  });

  it.each([true, false])("isolates failed restoration (public: %s), respects visibility and reopens the healthy saved match", async (badIsPublic) => {
    const f = await fixture(badIsPublic);
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), { tokenSalt: "isolated-recovery-auth", passwordKdf: TEST_ACCOUNT_PASSWORD_KDF });
    const account = await accountAuth.createAccountWithPassword({ loginName: "recovery", displayName: "Recovery", password: "Isoliertes Wiederaufnahme-Testpasswort 2026" });
    const statistics = new AccountMatchStatisticsService();
    for (const game of [f.bad, f.good]) await statistics.bindAuthenticatedParticipant({ matchId: game.matchId, participantSlot: "player_a", accountId: account.account.accountId, bindingSource: "authenticated_create" });
    const service = new MultiplayerService(f.storage, f.options);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const handle = createNetgridHttpServer(service, { accountAuth, accountStatistics: statistics });
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    const address = handle.server.address();
    if (!address || typeof address === "string") throw Error("Missing isolated test port");
    const base = `http://127.0.0.1:${address.port}`;
    try {
      const publicResponse = await fetch(base + "/api/public/matches?view=versioned");
      expect(publicResponse.status).toBe(200);
      const publicPayload = await publicResponse.json();
      expect(publicPayload.matches).toContainEqual(expect.objectContaining({ matchId: f.good.matchId }));
      if (badIsPublic) expect(publicPayload.matches).toContainEqual(expect.objectContaining({ matchId: f.bad.matchId, recoveryError: "stored_match_unavailable" }));
      else expect(JSON.stringify(publicPayload)).not.toContain(f.bad.matchId);
      const own = await fetch(base + "/api/account/active-matches?view=versioned", { headers: { cookie: `ng_account_session=${account.session.sessionToken}` } });
      expect(own.status).toBe(200);
      expect((await own.json()).matches).toEqual(expect.arrayContaining([
        expect.objectContaining({ matchId: f.bad.matchId, recoveryError: "stored_match_unavailable" }),
        expect.objectContaining({ matchId: f.good.matchId }),
      ]));
      expect(log).toHaveBeenCalledWith(JSON.stringify({ event: "match_presence_restore_failed", matchId: f.bad.matchId, code: "stored_match_invalid", stage: "startup" }));
      await expect(f.storage.load(f.bad.matchId)).rejects.toMatchObject({ code: "stored_match_invalid" });
      const before = (await f.storage.load(f.good.matchId))!;
      expect(before.match.humanAiOfflineSince).toBe(f.options.now());
      expect(await service.setConnected(f.good.matchId, "corp", f.good.hostSessionToken, true)).not.toHaveProperty("error");
      expect(await service.bootstrap(f.good.matchId, "corp", f.good.hostSessionToken)).toHaveProperty("playerView");
      expect(hashState((await f.storage.load(f.good.matchId))!.gameState)).toBe(hashState(before.gameState));
    } finally { await handle.close(); statistics.close(); log.mockRestore(); }
  });
});
