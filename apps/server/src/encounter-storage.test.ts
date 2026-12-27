import { describe, it, expect } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSqliteTransaction } from "./storage-sqlite";
import {
  EncounterStorage,
  ensureEncounterStorageSchema,
  reserveEncounterInTransaction,
  countEncounterSlotsInTransaction,
  type EncounterReservationInput,
} from "./encounter-storage";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-27T00:00:00Z");
function preparation(
  id: string,
  accounts: readonly string[],
  overrides: Partial<EncounterReservationInput> = {},
): EncounterReservationInput {
  return {
    encounterId: id,
    mode: "sealed",
    kind: accounts.length === 1 ? "solo" : "pvp",
    accountIds: accounts,
    state: "preparing",
    nowMs: NOW,
    retentionDays: 100,
    ...overrides,
  };
}
function conscious(
  id: string,
  accounts: readonly string[],
  overrides: Partial<EncounterReservationInput> = {},
): EncounterReservationInput {
  return {
    ...preparation(id, accounts),
    mode: "constructed",
    state: "saved",
    ...overrides,
  };
}
function memory() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  ensureEncounterStorageSchema(db);
  return { db, storage: new EncounterStorage({ db }), close: () => db.close() };
}

describe("S4 shared encounter storage", () => {
  it("counts a series once for both authenticated accounts, shares modes and never partially reserves when one account is full", () => {
    const f = memory();
    try {
      const a = f.storage;
      const first = a.reserve(preparation("series-1", ["alice", "bob"]));
      expect(a.reserve(preparation("series-1", ["bob", "alice"]))).toEqual(
        first,
      );
      expect(a.count("alice", NOW)).toEqual({
        used: 1,
        total: 5,
        remaining: 4,
        savedSolo: 0,
      });
      expect(a.count("bob", NOW).used).toBe(1);
      expect(a.markActive("series-1", NOW + 1, "match-1").state).toBe("active");
      expect(a.count("alice", NOW + 1).used).toBe(1); // active Sealed still reserves
      for (let i = 0; i < 4; i++)
        a.save(conscious("save-" + i, ["bob"], { nowMs: NOW + 1 }));
      expect(a.count("bob", NOW + 1).remaining).toBe(0);
      expect(() =>
        a.reserve(
          preparation("new-sealed", ["carol", "bob"], { nowMs: NOW + 1 }),
        ),
      ).toThrow("encounter_storage_full");
      expect(() =>
        a.save(
          conscious("new-construct", ["alice", "bob"], { nowMs: NOW + 1 }),
        ),
      ).toThrow("encounter_storage_full");
      expect(a.count("carol", NOW + 1).used).toBe(0);
      expect(a.count("alice", NOW + 1).used).toBe(1);
      expect(a.load("new-sealed", NOW + 1)).toBeUndefined();
      expect(a.load("new-construct", NOW + 1)).toBeUndefined();
      expect(a.list("bob", NOW + 1)).toHaveLength(5);
      expect(a.release("save-0", NOW + 2)).toBe(true);
      expect(a.release("save-0", NOW + 2)).toBe(false);
      expect(
        a.reserve(
          preparation("new-sealed", ["carol", "bob"], { nowMs: NOW + 2 }),
        ).accountIds,
      ).toEqual(["bob", "carol"]);
      expect(a.count("carol", NOW + 2).used).toBe(1);
    } finally {
      f.close();
    }
  });

  it("reserves in the caller's exact SQLite transaction before any pool write, rolling every slot back on failure", () => {
    const f = memory();
    try {
      f.db.exec("CREATE TABLE synthetic_pool (id TEXT PRIMARY KEY)");
      expect(() =>
        runSqliteTransaction(f.db, () => {
          reserveEncounterInTransaction(
            f.db,
            preparation("prepare-failed", ["alice", "bob"]),
          );
          f.db
            .prepare("INSERT INTO synthetic_pool VALUES (?)")
            .run("prepare-failed");
          throw Error("synthetic_generation_failure");
        }),
      ).toThrow("synthetic_generation_failure");
      expect(
        f.db.prepare("SELECT COUNT(*) AS n FROM synthetic_pool").get()!.n,
      ).toBe(0);
      expect(f.storage.load("prepare-failed", NOW)).toBeUndefined();
      expect(f.storage.count("alice", NOW).used).toBe(0);
      expect(f.storage.count("bob", NOW).used).toBe(0);
      const record = runSqliteTransaction(f.db, () => {
        const result = reserveEncounterInTransaction(
          f.db,
          preparation("prepare-ok", ["alice", "bob"]),
        );
        expect(countEncounterSlotsInTransaction(f.db, "bob", NOW).used).toBe(1);
        f.db.prepare("INSERT INTO synthetic_pool VALUES (?)").run("prepare-ok");
        return result;
      });
      expect(record.expiresAtMs).toBe(NOW + 100 * DAY);
      expect(
        f.db.prepare("SELECT COUNT(*) AS n FROM synthetic_pool").get()!.n,
      ).toBe(1);
      expect(f.storage.count("alice", NOW).used).toBe(1);
    } finally {
      f.close();
    }
  });

  it("keeps the active Constructed record uncounted, can re-save after real resume, but blocks new deliberate save only at capacity", () => {
    const f = memory();
    try {
      const a = f.storage;
      const old = a.save(
        conscious("reused", ["alice"], {
          matchId: "same-match",
          maxSavedSolo: 1,
        }),
      );
      expect(
        a.markActive("reused", NOW + DAY, "same-match").expiresAtMs,
      ).toBeNull();
      expect(a.count("alice", NOW + DAY).used).toBe(0);
      for (let i = 0; i < 5; i++)
        a.reserve(
          preparation("prepared-" + i, ["alice"], { nowMs: NOW + DAY }),
        );
      expect(a.listOpen(NOW + DAY)).toHaveLength(6); // active match still exists, only five reserved
      expect(() =>
        a.save(
          conscious("reused", ["alice"], {
            nowMs: NOW + DAY,
            maxSavedSolo: 1,
            matchId: "same-match",
          }),
        ),
      ).toThrow("encounter_storage_full");
      expect(a.load("reused", NOW + DAY)?.state).toBe("active");
      a.release("prepared-0", NOW + 2 * DAY);
      const saved = a.save(
        conscious("reused", ["alice"], {
          nowMs: NOW + 2 * DAY,
          retentionDays: 17,
          matchId: "same-match",
          maxSavedSolo: 1,
        }),
      );
      expect(saved.expiresAtMs).toBe(NOW + 19 * DAY);
      expect(saved.createdAtMs).toBe(old.createdAtMs);
      expect(
        a.save(
          conscious("reused", ["alice"], {
            nowMs: NOW + 3 * DAY,
            retentionDays: 100,
            matchId: "same-match",
            maxSavedSolo: 1,
          }),
        ),
      ).toEqual(saved);
      expect(a.count("alice", NOW + 3 * DAY)).toEqual({
        used: 5,
        total: 5,
        remaining: 0,
        savedSolo: 1,
      });
    } finally {
      f.close();
    }
  });

  it("retains a reserved Sealed slot while active and checks the independent solo save cap only on deliberate/technical storage", () => {
    const f = memory();
    try {
      const a = f.storage;
      a.save(conscious("saved-solo", ["alice"], { maxSavedSolo: 1 }));
      a.reserve(preparation("sealed", ["alice"], { maxSavedSolo: 1 }));
      a.markActive("sealed", NOW + 1, "sealed-match");
      expect(a.count("alice", NOW + 1).used).toBe(2);
      expect(() =>
        a.save(
          conscious("sealed", ["alice"], {
            mode: "sealed",
            nowMs: NOW + 2,
            maxSavedSolo: 1,
            matchId: "sealed-match",
          }),
        ),
      ).toThrow("encounter_solo_storage_full");
      expect(a.load("sealed", NOW + 2)?.state).toBe("active");
      a.release("saved-solo", NOW + 3);
      expect(
        a.save(
          conscious("sealed", ["alice"], {
            mode: "sealed",
            nowMs: NOW + 3,
            maxSavedSolo: 1,
            matchId: "sealed-match",
          }),
        ).state,
      ).toBe("saved");
      expect(a.count("alice", NOW + 3).savedSolo).toBe(1);
    } finally {
      f.close();
    }
  });

  it("enforces absolute exact expiry at day 100; day 99, passive reads, new settings and active play do not rewrite promises", () => {
    const f = memory();
    try {
      const a = f.storage;
      const record = a.reserve(preparation("due", ["alice", "bob"]));
      expect(a.load("due", NOW + 99 * DAY)).toEqual(record);
      expect(
        a.reserve(
          preparation("due", ["bob", "alice"], {
            nowMs: NOW + 99 * DAY,
            retentionDays: 1,
          }),
        ),
      ).toEqual(record);
      expect(a.count("bob", NOW + 99 * DAY).used).toBe(1);
      expect(() => a.markActive("due", NOW + 100 * DAY)).toThrow(
        "encounter_expired",
      );
      expect(a.load("due", NOW + 100 * DAY)).toMatchObject({
        state: "expired",
        terminalAtMs: NOW + 100 * DAY,
        expiresAtMs: NOW + 100 * DAY,
      });
      expect(a.count("alice", NOW + 100 * DAY).used).toBe(0);
      expect(a.count("bob", NOW + 100 * DAY).used).toBe(0);
      expect(a.expire(NOW + 100 * DAY).map((r) => r.encounterId)).toEqual([
        "due",
      ]);
      expect(a.expire(NOW + 101 * DAY).map((r) => r.encounterId)).toEqual([
        "due",
      ]); // pending actual lifecycle finalization
      expect(a.finalizeExpired("due", NOW + 101 * DAY)).toBe(true);
      expect(a.finalizeExpired("due", NOW + 101 * DAY)).toBe(false);
      expect(a.expire(NOW + 102 * DAY)).toEqual([]);
      expect(() =>
        a.reserve(
          preparation("due", ["alice", "bob"], { nowMs: NOW + 102 * DAY }),
        ),
      ).toThrow("encounter_expired");
      const next = a.reserve(
        preparation("active", ["alice"], {
          nowMs: NOW + 102 * DAY,
          retentionDays: 2,
        }),
      );
      a.markActive("active", NOW + 103 * DAY, "m");
      expect(a.load("active", next.expiresAtMs! + DAY)?.state).toBe("active");
      expect(a.count("alice", next.expiresAtMs! + DAY).used).toBe(1);
    } finally {
      f.close();
    }
  });

  it("keeps technical return deadlines exact, including one-account technical PvP, never upgrades a passive retry to a 100-day save", () => {
    const f = memory();
    try {
      const a = f.storage,
        cutoff = NOW + 5 * 60_000;
      const technical = a.reserveTechnical({
        ...conscious("technical", ["alice"], { kind: "pvp" }),
        state: "saved",
        expiresAtMs: cutoff,
      });
      expect(technical.retentionKind).toBe("technical");
      expect(technical.expiresAtMs).toBe(cutoff);
      expect(
        a.reserveTechnical({
          ...conscious("technical", ["alice"], {
            kind: "pvp",
            nowMs: NOW + 30_000,
          }),
          state: "saved",
          expiresAtMs: cutoff + DAY,
        }),
      ).toEqual(technical);
      expect(a.load("technical", cutoff - 1)).toEqual(technical);
      expect(() =>
        a.save(conscious("conscious-guest", ["alice"], { kind: "pvp" })),
      ).toThrow("encounter_invalid");
      expect(() =>
        a.reserve(preparation("sealed-guest", ["alice"], { kind: "pvp" })),
      ).toThrow("encounter_invalid");
      expect(a.load("technical", cutoff)?.state).toBe("expired");
      expect(a.count("alice", cutoff).used).toBe(0);
      const saved = a.save(
        conscious("explicit", ["alice", "bob"], {
          nowMs: cutoff,
          retentionDays: 20,
          expiresAtMs: cutoff + DAY,
        }),
      );
      expect(saved.retentionKind).toBe("conscious");
      expect(saved.expiresAtMs).toBe(cutoff + DAY); // exact owner-supplied prior promise
    } finally {
      f.close();
    }
  });

  it("grandfathers historical over-limit promises without rewriting their deadlines or evicting records", () => {
    const f = memory();
    try {
      const a = f.storage;
      for (let i = 0; i < 4; i++)
        a.adoptExisting({
          ...preparation("legacy-" + i, ["alice"], {
            nowMs: NOW + DAY,
            maxTotal: 2,
          }),
          createdAtMs: NOW,
          expiresAtMs: NOW + 100 * DAY,
        });
      const old = a.adoptExisting({
        ...conscious("legacy-tech", ["alice"], {
          nowMs: NOW + DAY,
          kind: "pvp",
          maxTotal: 2,
        }),
        createdAtMs: NOW,
        expiresAtMs: NOW + 2 * DAY,
        retentionKind: "technical",
      });
      expect(old.expiresAtMs).toBe(NOW + 2 * DAY);
      expect(a.count("alice", NOW + DAY, 2)).toMatchObject({
        used: 5,
        remaining: 0,
        total: 2,
      });
      expect(() =>
        a.reserve(
          preparation("new", ["alice"], { nowMs: NOW + DAY, maxTotal: 2 }),
        ),
      ).toThrow("encounter_storage_full");
      expect(a.markActive("legacy-0", NOW + DAY, "m").state).toBe("active");
      expect(a.load("legacy-1", NOW + DAY)?.expiresAtMs).toBe(NOW + 100 * DAY);
      expect(
        a.adoptExisting({
          ...preparation("old-expired", ["bob"], { nowMs: NOW + 2 * DAY }),
          createdAtMs: NOW,
          expiresAtMs: NOW + DAY,
        }).state,
      ).toBe("expired");
      expect(a.count("bob", NOW + 2 * DAY).used).toBe(0);
    } finally {
      f.close();
    }
  });

  it("conditionally compensates failed start/save only, restores the exact former deadline, does not resurrect terminal or stale receipts", () => {
    const f = memory();
    try {
      const a = f.storage;
      const before = a.reserve(preparation("activation", ["alice"]));
      a.markActive("activation", NOW + 99 * DAY, "attempt");
      expect(a.rollbackActivation(before, NOW + 99 * DAY, "different")).toBe(
        false,
      );
      expect(a.rollbackActivation(before, NOW + 99 * DAY, "attempt")).toBe(
        true,
      );
      expect(a.load("activation", NOW + 99 * DAY)).toEqual(before);
      const again = a.markActive("activation", NOW + 99 * DAY, "attempt-2");
      expect(again.state).toBe("active");
      expect(a.rollbackActivation(before, NOW + 100 * DAY, "attempt-2")).toBe(
        true,
      );
      expect(a.load("activation", NOW + 100 * DAY)).toMatchObject({
        state: "expired",
        expiresAtMs: NOW + 100 * DAY,
        terminalAtMs: NOW + 100 * DAY,
      });
      expect(a.rollbackActivation(before, NOW + 100 * DAY, "attempt-2")).toBe(
        false,
      );
      const fresh = a.save(conscious("new-failure", ["bob"]));
      expect(
        a.rollbackSave(undefined, "new-failure", NOW + 1, {
          ...fresh,
          expiresAtMs: fresh.expiresAtMs! + 1,
        }),
      ).toBe(false);
      expect(a.rollbackSave(undefined, "new-failure", NOW + 1, fresh)).toBe(
        true,
      );
      expect(a.load("new-failure", NOW + 1)).toBeUndefined();
      a.save(conscious("new-failure", ["bob"], { nowMs: NOW + 2 }));
      const active = a.markActive("new-failure", NOW + 3, "m");
      const saved = a.save(
        conscious("new-failure", ["bob"], { nowMs: NOW + 4, matchId: "m" }),
      );
      expect(a.rollbackSave(active, "new-failure", NOW + 5, saved)).toBe(true);
      expect(a.load("new-failure", NOW + 5)).toEqual(active);
      expect(a.count("bob", NOW + 5).used).toBe(0);
    } finally {
      f.close();
    }
  });

  it("reconciles only a previously persisted same-match resume strictly before expiry, even if a quota read marked it due", () => {
    const f = memory();
    try {
      const a = f.storage;
      const cutoff = NOW + DAY;
      a.save(
        conscious("race", ["alice"], { matchId: "m", expiresAtMs: cutoff }),
      );
      expect(a.count("alice", cutoff).used).toBe(0);
      expect(a.load("race", cutoff)?.state).toBe("expired");
      expect(() =>
        a.reconcileActive("race", "wrong", cutoff - 1, cutoff),
      ).toThrow("encounter_conflict");
      expect(() => a.reconcileActive("race", "m", cutoff, cutoff)).toThrow(
        "encounter_expired",
      );
      const reconciled = a.reconcileActive("race", "m", cutoff - 1, cutoff + 1);
      expect(reconciled).toMatchObject({
        state: "active",
        expiresAtMs: null,
        terminalAtMs: null,
        finalizedAtMs: null,
      });
      expect(a.count("alice", cutoff + 1).used).toBe(0);
      expect(a.reconcileActive("race", "m", cutoff - 1, cutoff + 2)).toEqual(
        reconciled,
      );
      a.save(
        conscious("after-finalize", ["bob"], {
          matchId: "n",
          expiresAtMs: cutoff,
        }),
      );
      expect(a.finalizeExpired("after-finalize", cutoff)).toBe(true);
      expect(() =>
        a.reconcileActive("after-finalize", "n", cutoff - 1, cutoff + 1),
      ).toThrow("encounter_expired");
      a.save(conscious("unbound", ["bob"], { expiresAtMs: cutoff }));
      expect(() =>
        a.reconcileActive("unbound", "invented", cutoff - 1, cutoff),
      ).toThrow("encounter_conflict");
      // A late ledger mark does not evict another newly reserved encounter:
      // the historical actual Sealed resume is grandfathered, slots can be
      // temporarily over limit just as with already promised legacy saves.
      a.save(
        conscious("sealed-race", ["carol"], {
          mode: "sealed",
          matchId: "s",
          expiresAtMs: cutoff,
          maxTotal: 1,
        }),
      );
      a.reserve(
        preparation("other-slot", ["carol"], { nowMs: cutoff, maxTotal: 1 }),
      );
      expect(
        a.reconcileActive("sealed-race", "s", cutoff - 1, cutoff + 1).state,
      ).toBe("active");
      expect(a.count("carol", cutoff + 1, 1).used).toBe(2);
      expect(
        a.expire(cutoff + 1).some((r) => r.encounterId === "sealed-race"),
      ).toBe(false);
    } finally {
      f.close();
    }
  });

  it("binds the genuine next series match via active-only predecessor CAS and keeps one slot", () => {
    const f = memory();
    try {
      const a = f.storage;
      a.reserve(preparation("series", ["alice", "bob"]));
      a.markActive("series", NOW + 1, "game-1");
      expect(() =>
        a.bindNextMatch("series", "wrong", "game-2", NOW + 2),
      ).toThrow("encounter_conflict");
      const next = a.bindNextMatch("series", "game-1", "game-2", NOW + 2);
      expect(next.matchId).toBe("game-2");
      expect(next.expiresAtMs).toBeNull();
      expect(a.bindNextMatch("series", "game-1", "game-2", NOW + 3)).toEqual(
        next,
      );
      expect(a.count("alice", NOW + 3).used).toBe(1);
      expect(a.count("bob", NOW + 3).used).toBe(1);
      a.save(
        conscious("series", ["alice", "bob"], {
          mode: "sealed",
          matchId: "game-2",
          nowMs: NOW + 4,
        }),
      );
      expect(() =>
        a.bindNextMatch("series", "game-2", "game-3", NOW + 5),
      ).toThrow("encounter_conflict");
    } finally {
      f.close();
    }
  });

  it("adopts only the bound actual legacy match, preserving saved expiry or active reservation despite preparatory age", () => {
    const f = memory();
    try {
      const a = f.storage;
      const later = NOW + 100 * DAY;
      const started = NOW + 1;
      a.reserve(
        preparation("old-active", ["alice"], {
          matchId: "active-game",
          maxTotal: 1,
        }),
      );
      a.reserve(
        preparation("other-slot", ["alice"], { nowMs: later, maxTotal: 1 }),
      );
      expect(a.load("old-active", later)?.state).toBe("expired");
      expect(() =>
        a.adoptBoundLegacyMatch(
          "old-active",
          "wrong",
          "active",
          started,
          null,
          "technical",
          later,
        ),
      ).toThrow("encounter_conflict");
      const active = a.adoptBoundLegacyMatch(
        "old-active",
        "active-game",
        "active",
        started,
        null,
        "technical",
        later,
      );
      expect(active.state).toBe("active");
      expect(active.expiresAtMs).toBeNull();
      expect(a.count("alice", later, 1).used).toBe(2);

      const exact = later + DAY;
      a.reserve(preparation("old-save", ["bob"], { matchId: "save-game" }));
      const saved = a.adoptBoundLegacyMatch(
        "old-save",
        "save-game",
        "saved",
        started,
        exact,
        "technical",
        later,
      );
      expect(saved.state).toBe("saved");
      expect(saved.expiresAtMs).toBe(exact);
      expect(saved.retentionKind).toBe("technical");
      expect(() =>
        a.adoptBoundLegacyMatch(
          "old-save",
          "save-game",
          "saved",
          started,
          exact + DAY,
          "technical",
          later,
        ),
      ).toThrow("encounter_conflict");
      expect(a.load("old-save", exact)?.state).toBe("expired");

      a.reserve(preparation("old-due", ["carol"], { matchId: "due-game" }));
      const due = a.adoptBoundLegacyMatch(
        "old-due",
        "due-game",
        "saved",
        started,
        later,
        "conscious",
        later,
      );
      expect(due.state).toBe("expired");
      expect(due.terminalAtMs).toBe(later);

      a.reserve(
        preparation("old-finalized", ["dan"], { matchId: "final-game" }),
      );
      expect(a.finalizeExpired("old-finalized", later)).toBe(true);
      expect(() =>
        a.adoptBoundLegacyMatch(
          "old-finalized",
          "final-game",
          "active",
          started,
          null,
          "technical",
          later,
        ),
      ).toThrow("encounter_expired");
      a.reserve(preparation("unbound-legacy", ["ed"]));
      expect(() =>
        a.adoptBoundLegacyMatch(
          "unbound-legacy",
          "unknown",
          "active",
          started,
          null,
          "technical",
          later,
        ),
      ).toThrow("encounter_conflict");
    } finally {
      f.close();
    }
  });

  it("persists quota and deadlines across independent configured SQLite connections and restart", () => {
    const temp = mkdtempSync(join(tmpdir(), "netgrid-encounter-s4-"));
    const dbPath = join(temp, "test.sqlite");
    let a = new EncounterStorage({ dbPath }),
      b = new EncounterStorage({ dbPath });
    try {
      const first = a.reserve(
        preparation("one", ["alice", "bob"], { maxTotal: 1 }),
      );
      expect(() =>
        b.reserve(preparation("race", ["carol", "bob"], { maxTotal: 1 })),
      ).toThrow("encounter_storage_full");
      expect(b.count("carol", NOW, 1).used).toBe(0);
      a.close();
      b.close();
      a = new EncounterStorage({ dbPath });
      b = new EncounterStorage({ dbPath });
      expect(b.load("one", NOW + 99 * DAY)).toEqual(first);
      expect(a.count("alice", NOW + 99 * DAY, 1).used).toBe(1);
      const next = b.reserve(
        preparation("race", ["bob", "carol"], {
          nowMs: NOW + 100 * DAY,
          maxTotal: 1,
          retentionDays: 5,
        }),
      );
      expect(next.expiresAtMs).toBe(NOW + 105 * DAY);
      expect(a.load("one", NOW + 100 * DAY)?.state).toBe("expired");
      expect(a.count("alice", NOW + 100 * DAY, 1).used).toBe(0);
      expect(a.count("bob", NOW + 100 * DAY, 1).used).toBe(1);
      expect(a.count("carol", NOW + 100 * DAY, 1).used).toBe(1);
    } finally {
      a.close();
      b.close();
      rmSync(temp, { recursive: true, force: true });
    }
  });
});
