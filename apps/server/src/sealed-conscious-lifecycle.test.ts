import { describe, expect, it, vi } from "vitest";
import { hashState } from "@netgrid/engine";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteMatchStorage } from "./storage-sqlite";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type MultiplayerStorage,
  type StoredMatch,
} from "./multiplayer";
import { matchInterruptionPolicy } from "./match-interruption-policy";
import { resolveDeckSetup } from "./deck-setup";

const start = Date.parse("2026-12-27T18:00:00Z");
const day = 86_400_000;

function fixture(storage: MultiplayerStorage = new InMemoryMatchStorage()) {
  let now = start;
  let capacity = true;
  let policy = matchInterruptionPolicy();
  const reserve = vi.fn(
    async (_record: StoredMatch, _deadline: string) => capacity,
  );
  const release = vi.fn(async () => {});
  const markActive = vi.fn(async () => {});
  const rollback = vi.fn(async () => {});
  const make = () => {
    const service = new MultiplayerService(storage, {
      tokenSalt: "synthetic-conscious-lifecycle",
      now: () => new Date(now).toISOString(),
    });
    service.configureMatchInterruptionPolicy(() => policy);
    service.configureMatchStorageQuota(async () => true);
    service.configureConsciousStorage({
      durationMs: () => policy.consciousStorageDays * day,
      reserve,
      release,
      markActive,
      rollback,
    });
    return service;
  };
  return {
    service: make(),
    make,
    reserve,
    release,
    markActive,
    rollback,
    set: (elapsed: number) => {
      now = start + elapsed;
    },
    setDays: (days: number) => {
      policy = matchInterruptionPolicy({ consciousStorageDays: days });
    },
    setCapacity: (available: boolean) => {
      capacity = available;
    },
  };
}

async function solo(service: MultiplayerService) {
  const match = await service.createMatch({
    hostSide: "runner",
    mode: "human_runner_vs_corp_ai",
    identityKind: "account",
    seed: "synthetic-conscious-solo",
  });
  const actor = {
    matchId: match.matchId,
    side: match.hostSide,
    sessionToken: match.hostSessionToken,
  };
  const socket = {};
  await service.setConnected(
    actor.matchId,
    actor.side,
    actor.sessionToken,
    true,
    undefined,
    socket,
  );
  return { actor, socket };
}

describe("conscious storage lifecycle", () => {
  it("preserves explicit solo save across restart and expires at exactly day 100 without rating or a long timer", async () => {
    const f = fixture();
    const { actor, socket } = await solo(f.service);
    const before = (await f.service.loadForTest(actor.matchId))!;
    f.set(1_000);
    const saved = await f.service.pauseMatch({
      ...actor,
      knownMatchVersion: before.match.matchVersion,
      action: "request",
    });
    expect(saved.ok).toBe(true);
    const paused = (await f.service.loadForTest(actor.matchId))!;
    const deadline = new Date(start + 1_000 + 100 * day).toISOString();
    expect(paused.match.matchInterruption).toMatchObject({
      reason: "agreed_pause",
      storage: "saved",
      resumeDeadline: deadline,
      clockFrozen: true,
    });
    expect(f.reserve).toHaveBeenCalledTimes(1);
    expect(f.reserve.mock.calls[0]?.[1]).toBe(deadline);
    expect(f.service.humanAiPresenceDeadline(paused.match)).toBeUndefined();
    expect(hashState(paused.gameState)).toBe(hashState(before.gameState));
    await f.service.setConnected(
      actor.matchId,
      actor.side,
      actor.sessionToken,
      false,
      undefined,
      socket,
    );
    f.set(99 * day + 1_000);
    const restarted = f.make();
    await restarted.advanceHumanAiPresence(actor.matchId, true);
    const retained = (await restarted.loadForTest(actor.matchId))!;
    expect(retained.match.matchInterruption).toMatchObject({
      reason: "agreed_pause",
      resumeDeadline: deadline,
    });
    expect(retained.match.humanAiOfflineSince).toBeUndefined();
    expect(hashState(retained.gameState)).toBe(hashState(before.gameState));
    expect(
      await restarted.rejoinBoundAccountMatch(
        actor.matchId,
        async () => "player_a",
      ),
    ).toMatchObject({ error: { code: "match_not_active" } });
    f.set(100 * day + 1_000);
    const expired = await restarted.resumeAccountMatch({
      matchId: actor.matchId,
      knownMatchVersion: retained.match.matchVersion,
      actorSlot: "player_a",
      ready: async () => true,
    });
    expect(expired).toMatchObject({ error: { code: "match_terminal" } });
    const final = (await restarted.loadForTest(actor.matchId))!;
    expect(final.match.status).toBe("cancelled");
    expect(final.resultSnapshot).toBeUndefined();
    expect(hashState(final.gameState)).toBe(hashState(before.gameState));
    expect(await restarted.expireStoredEncounter(actor.matchId)).toBe(false);
    expect(f.release).toHaveBeenCalledTimes(1);
    expect(f.markActive).not.toHaveBeenCalled();
  });

  it("only renews the explicit duration after a real solo resume and a second deliberate save", async () => {
    const f = fixture();
    const { actor } = await solo(f.service);
    const before = (await f.service.loadForTest(actor.matchId))!;
    expect(
      (
        await f.service.pauseMatch({
          ...actor,
          knownMatchVersion: before.match.matchVersion,
          action: "request",
        })
      ).ok,
    ).toBe(true);
    const paused = (await f.service.loadForTest(actor.matchId))!;
    f.set(day);
    f.setDays(7);
    const resumed = await f.service.resumeAccountMatch({
      matchId: actor.matchId,
      knownMatchVersion: paused.match.matchVersion,
      actorSlot: "player_a",
      ready: async () => true,
    });
    if ("error" in resumed) throw new Error(resumed.error.code);
    expect(f.markActive).not.toHaveBeenCalled();
    expect(
      (await f.service.loadForTest(actor.matchId))!.match.lastStorageResumeAt,
    ).toBeUndefined();
    const nextActor = {
      matchId: actor.matchId,
      side: resumed.actor.side,
      sessionToken: resumed.actor.sessionToken,
    };
    await f.service.setConnected(
      nextActor.matchId,
      nextActor.side,
      nextActor.sessionToken,
      true,
      undefined,
      {},
    );
    expect(f.markActive).toHaveBeenCalledTimes(1);
    const active = (await f.service.loadForTest(actor.matchId))!;
    expect(active.match.matchInterruption).toBeUndefined();
    expect(active.match.lastStorageResumeAt).toBe(
      new Date(start + day).toISOString(),
    );
    expect(hashState(active.gameState)).toBe(hashState(before.gameState));
    expect(
      (
        await f.service.pauseMatch({
          ...nextActor,
          knownMatchVersion: active.match.matchVersion,
          action: "request",
        })
      ).ok,
    ).toBe(true);
    expect(
      (await f.service.loadForTest(actor.matchId))!.match.matchInterruption
        ?.resumeDeadline,
    ).toBe(new Date(start + 8 * day).toISOString());
    expect(
      (await f.service.loadForTest(actor.matchId))!.match.lastStorageResumeAt,
    ).toBeUndefined();
  });

  it("recovers a deliberately saved match from a new SQLite connection without changing the prior promise", async () => {
    const directory = await mkdtemp(join(tmpdir(), "netgrid-conscious-save-"));
    const dbPath = join(directory, "match.sqlite");
    let storage = new SqliteMatchStorage({ dbPath, backupDir: directory });
    try {
      const first = fixture(storage);
      const { actor } = await solo(first.service);
      const initial = (await first.service.loadForTest(actor.matchId))!;
      expect(
        (
          await first.service.pauseMatch({
            ...actor,
            knownMatchVersion: initial.match.matchVersion,
            action: "request",
          })
        ).ok,
      ).toBe(true);
      const saved = (await first.service.loadForTest(actor.matchId))!;
      storage.close();
      storage = new SqliteMatchStorage({ dbPath, backupDir: directory });
      const second = fixture(storage);
      second.set(99 * day);
      second.setDays(3);
      await second.service.advanceHumanAiPresence(actor.matchId, true);
      const recovered = (await second.service.loadForTest(actor.matchId))!;
      expect(recovered.match.matchInterruption).toEqual(
        saved.match.matchInterruption,
      );
      expect(recovered.match.playerClock).toEqual(saved.match.playerClock);
      expect(recovered.privateDeckSnapshots).toEqual(
        saved.privateDeckSnapshots,
      );
      expect(hashState(recovered.gameState)).toBe(hashState(initial.gameState));
      expect(await second.service.expireStoredEncounter(actor.matchId)).toBe(
        false,
      );
      second.set(100 * day);
      expect(await second.service.expireStoredEncounter(actor.matchId)).toBe(
        true,
      );
      expect(await second.service.expireStoredEncounter(actor.matchId)).toBe(
        false,
      );
      expect(second.release).toHaveBeenCalledTimes(1);
    } finally {
      storage.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps a legacy deliberately agreed deadline rather than retroactively extending it", async () => {
    const storage = new InMemoryMatchStorage();
    const f = fixture(storage);
    const { actor } = await solo(f.service);
    const initial = (await f.service.loadForTest(actor.matchId))!;
    const deadline = new Date(start + 2 * day).toISOString();
    initial.match.matchInterruption = {
      reason: "agreed_pause",
      startedAt: new Date(start).toISOString(),
      hiddenAt: new Date(start).toISOString(),
      resumeDeadline: deadline,
      storage: "saved",
      clockFrozen: true,
      hiddenPublished: true,
    };
    await storage.save(initial);
    f.set(day);
    const restarted = f.make();
    await restarted.advanceHumanAiPresence(actor.matchId, true);
    expect(
      (await restarted.loadForTest(actor.matchId))!.match.matchInterruption
        ?.resumeDeadline,
    ).toBe(deadline);
    f.set(2 * day);
    expect(await restarted.expireStoredEncounter(actor.matchId)).toBe(true);
    expect(f.release).toHaveBeenCalledTimes(1);
  });

  it("rolls back a newly reserved slot only when the authoritative save did not commit", async () => {
    class FailingStorage extends InMemoryMatchStorage {
      failNext = false;
      override async save(record: StoredMatch): Promise<void> {
        if (this.failNext) {
          this.failNext = false;
          throw Error("synthetic-save-failure");
        }
        return super.save(record);
      }
    }
    const storage = new FailingStorage();
    const f = fixture(storage);
    const { actor } = await solo(f.service);
    const initial = (await f.service.loadForTest(actor.matchId))!;
    storage.failNext = true;
    await expect(
      f.service.pauseMatch({
        ...actor,
        knownMatchVersion: initial.match.matchVersion,
        action: "request",
      }),
    ).rejects.toThrow("synthetic-save-failure");
    expect(f.reserve).toHaveBeenCalledTimes(1);
    expect(f.rollback).toHaveBeenCalledTimes(1);
    const after = (await f.service.loadForTest(actor.matchId))!;
    expect(after.match.matchInterruption).toBeUndefined();
    expect(after.match.matchVersion).toBe(initial.match.matchVersion);
    expect(hashState(after.gameState)).toBe(hashState(initial.gameState));
  });

  it("uses the trusted two-snapshot PvP record, keeps guest token private, and accepts only mutual pause and resume", async () => {
    const f = fixture();
    const { runnerSnapshot, corpSnapshot } = resolveDeckSetup();
    const matchId = "sealed-lifecycle-fixture";
    const host = await f.service.createMatch({
      hostSide: "corp",
      mode: "human_vs_human",
      identityKind: "account",
      isPublic: false,
      participantIdentities: { player_a: "account", player_b: "account" },
      sealedPvp: {
        pvp: true,
        sessionId: "sealed-pvp-test",
        matchId,
        initialSide: "corp",
        runner: runnerSnapshot,
        corp: corpSnapshot,
      },
      sealedPvpGuest: { displayName: "Second account" },
    });
    expect(host.matchStatus).toBe("active");
    expect(host.joinUrl).toBeUndefined();
    const initial = (await f.service.loadForTest(matchId))!;
    expect(initial.privateDeckSnapshots).toBeUndefined();
    expect(initial.privateSealedSolo).toMatchObject({
      pvp: true,
      runner: runnerSnapshot,
      corp: corpSnapshot,
    });
    expect(initial.sessions.map((s) => s.side).sort()).toEqual([
      "corp",
      "runner",
    ]);
    const guest = await f.service.rejoinBoundAccountMatch(
      matchId,
      async () => "player_b",
    );
    if ("error" in guest) throw new Error(guest.error.code);
    const a = {
      matchId,
      side: host.hostSide,
      sessionToken: host.hostSessionToken,
    };
    const b = { matchId, side: guest.side, sessionToken: guest.sessionToken };
    expect(guest.side).toBe("runner");
    expect(guest.sessionToken).not.toBe(a.sessionToken);
    await f.service.setConnected(
      matchId,
      a.side,
      a.sessionToken,
      true,
      undefined,
      {},
    );
    await f.service.setConnected(
      matchId,
      b.side,
      b.sessionToken,
      true,
      undefined,
      {},
    );
    const before = (await f.service.loadForTest(matchId))!;
    expect(
      (
        await f.service.pauseMatch({
          ...a,
          knownMatchVersion: before.match.matchVersion,
          action: "request",
        })
      ).ok,
    ).toBe(true);
    const requested = (await f.service.loadForTest(matchId))!;
    const requestId = requested.match.matchPauseRequest!.requestId;
    expect(f.reserve).not.toHaveBeenCalled();
    expect(
      (
        await f.service.pauseMatch({
          ...a,
          knownMatchVersion: requested.match.matchVersion,
          action: "accept",
          requestId,
        })
      ).ok,
    ).toBe(false);
    f.setCapacity(false);
    expect(
      await f.service.pauseMatch({
        ...b,
        knownMatchVersion: requested.match.matchVersion,
        action: "accept",
        requestId,
      }),
    ).toMatchObject({ ok: false, error: { code: "match_storage_limit" } });
    const refused = (await f.service.loadForTest(matchId))!;
    expect(refused.match.matchInterruption).toBeUndefined();
    expect(refused.match.matchVersion).toBe(requested.match.matchVersion);
    expect(hashState(refused.gameState)).toBe(hashState(before.gameState));
    f.setCapacity(true);
    expect(
      (
        await f.service.pauseMatch({
          ...b,
          knownMatchVersion: requested.match.matchVersion,
          action: "accept",
          requestId,
        })
      ).ok,
    ).toBe(true);
    const paused = (await f.service.loadForTest(matchId))!;
    expect(paused.match.matchInterruption).toMatchObject({
      reason: "agreed_pause",
      storage: "saved",
    });
    f.set(day);
    const resumed = await f.service.resumeAccountMatch({
      matchId,
      knownMatchVersion: paused.match.matchVersion,
      actorSlot: "player_a",
      ready: async () => true,
    });
    if ("error" in resumed || !resumed.opponent)
      throw new Error("Mutual resume unavailable");
    expect(f.markActive).not.toHaveBeenCalled();
    await f.service.setConnected(
      matchId,
      resumed.actor.side,
      resumed.actor.sessionToken,
      true,
      undefined,
      {},
    );
    expect(f.markActive).not.toHaveBeenCalled();
    await f.service.setConnected(
      matchId,
      resumed.opponent.side,
      resumed.opponent.sessionToken,
      true,
      undefined,
      {},
    );
    expect(f.markActive).toHaveBeenCalledTimes(1);
    const after = (await f.service.loadForTest(matchId))!;
    expect(after.match.matchInterruption).toBeUndefined();
    expect(after.match.lastStorageResumeAt).toBe(
      new Date(start + day).toISOString(),
    );
    expect(after.privateSealedSolo).toEqual(initial.privateSealedSolo);
    expect(hashState(after.gameState)).toBe(hashState(before.gameState));
  });
});
