import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { hashState } from "@netgrid/engine";
import { SqliteMatchStorage } from "./storage-sqlite";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { buildSidePayload } from "./multiplayer-payload";
import { INITIAL_STATE_SNAPSHOT_ID } from "./state-snapshot-id";
import {
  viacoxFixture,
  storedViacox,
  payloadDeps,
} from "./viacox-reveal.test-support";

it("keeps Viacox in the SQLite connection window for both players without loading the engine journal", async () => {
  const dir = await mkdtemp(join(tmpdir(), "netgrid-viacox-"));
  const storage = new SqliteMatchStorage({
    dbPath: join(dir, "test.sqlite"),
    backupDir: dir,
  });
  try {
    // Prepare the two test participants separately. SQLite appends to existing
    // histories, so the first persisted event must belong to this scenario.
    const options = { tokenSalt: "viacox-connection-test" };
    const setup = new MultiplayerService(new InMemoryMatchStorage(), options);
    const service = new MultiplayerService(storage, options);
    const created = await setup.createMatch({ hostSide: "runner" });
    const join = new URL(created.joinUrl!).searchParams.get("joinToken")!;
    const joined = await setup.joinMatch(created.matchId, {
      token: join,
      displayName: "Corp",
    });
    if ("error" in joined) throw Error(joined.error.code);
    const original = await setup.loadForTest(created.matchId);
    if (!original) throw Error("missing match");
    const { after, event, target } = viacoxFixture(created.matchId);
    const record = storedViacox(after);
    record.tokens = original.tokens;
    record.sessions = original.sessions;
    await storage.save(record);
    const connection = await storage.loadForConnection(after.matchId);
    if (!connection) throw Error("missing connection");
    expect(connection.gameState.eventLog).toEqual([]);
    expect(JSON.stringify(connection.eventLog)).not.toContain(
      "knownForcedGripCardDefinitionId",
    );
    const stored = connection.eventLog.find(
      (e) => e.eventId === event.eventId,
    )!;
    const stale = structuredClone(connection);
    const replaced = stale.eventLog.find((e) => e.eventId === event.eventId)!;
    replaced.publicPayload.historyRevision =
      (stored.publicPayload.historyRevision ?? 0) + 1;
    for (const side of ["corp", "runner"] as const) {
      expect(
        JSON.stringify(
          buildSidePayload(stale, side, payloadDeps).playerView.publicEvents,
        ),
      ).not.toContain("knownForcedGripCardDefinitionId");
      const live = buildSidePayload(record, side, payloadDeps);
      const reconnect = await service.reconnectMatch(created.matchId, {
        side,
        sessionToken:
          side === "runner" ? created.hostSessionToken : joined.sessionToken,
        reconnectToken:
          side === "runner"
            ? created.hostReconnectToken
            : joined.reconnectToken,
      });
      if ("error" in reconnect) throw Error(reconnect.error.code);
      if (!reconnect.playerView) throw Error("missing player view");
      const actual = reconnect.playerView.publicEvents.find(
        (e) => e.eventId === event.eventId,
      )!;
      expect(actual.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({ knownForcedGripCardDefinitionId: 356 }),
      );
      expect(JSON.stringify(actual)).not.toContain(target);
      expect(reconnect.playerView.publicEvents).toEqual(
        live.playerView.publicEvents,
      );
    }
  } finally {
    storage.close();
  }
});

it("limits Viacox to participant replays regardless of public replay perspective", async () => {
  const { after, initial, event, target } = viacoxFixture();
  const record = storedViacox({
    ...after,
    eventLog: after.eventLog.slice(initial.eventLog.length),
  });
  record.match.status = "abandoned";
  record.match.replaySharing = "download";
  record.stateSnapshots.push({
    snapshotId: INITIAL_STATE_SNAPSHOT_ID,
    matchId: after.matchId,
    stateVersion: initial.stateVersion,
    matchVersion: 1,
    stateHash: hashState(initial),
    gameState: initial,
    createdAt: record.match.createdAt,
    hiddenInfoBarrier: false,
  });
  const dir = await mkdtemp(join(tmpdir(), "netgrid-viacox-replay-"));
  const storage = new SqliteMatchStorage({
    dbPath: join(dir, "test.sqlite"),
    backupDir: dir,
  });
  try {
    await storage.save(record);
    const service = new MultiplayerService(storage, {
      tokenSalt: "viacox-test",
    });
    for (const perspective of ["corp", "runner", "local_analysis"] as const) {
      for (const op of ["view", "download"] as const) {
        const result = await service.loadReplayView(
          after.matchId,
          perspective,
          {},
          op,
        );
        if (!result.ok) throw Error(result.error.code);
        expect(result.replay.openHands).toBe(false);
        expect(result.replay.replayErrors).toEqual([]);
        expect(
          result.replay.publicEvents.some((e) => e.eventId === event.eventId),
        ).toBe(true);
        expect(result.replay.frames.length).toBeGreaterThan(0);
        const wire = JSON.stringify(result.replay);
        expect(wire).not.toContain("knownForcedGripCardDefinitionId");
        expect(wire).not.toContain("forcedGripReveals");
        expect(wire).not.toContain(target);
      }
      const download = await service.exportReplay(after.matchId, perspective);
      if (perspective === "local_analysis") {
        expect(download.ok).toBe(false);
        continue;
      }
      if (!download.ok) throw Error(download.error.code);
      expect(download.artifact.replay.openHands).toBe(false);
      expect(JSON.stringify(download.artifact)).not.toContain(
        "knownForcedGripCardDefinitionId",
      );
      expect(JSON.stringify(download.artifact)).not.toContain(target);
      const result = await service.loadReplayView(after.matchId, perspective, {
        participantAccount: true,
      });
      if (!result.ok) throw Error(result.error.code);
      expect(result.replay.openHands).toBe(true);
      const opening = result.replay.publicEvents.find(
        (e) => e.eventId === event.eventId,
      )!;
      expect(opening.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({ knownForcedGripCardDefinitionId: 356 }),
      );
      expect(JSON.stringify(opening)).not.toContain(target);
    }
  } finally {
    storage.close();
  }
});
