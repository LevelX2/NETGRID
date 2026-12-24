import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import {
  InMemoryAccountStorage,
  SqliteAccountStorage,
} from "./account-session";
import {
  BetaAdministrationStore,
  BETA_METRICS_STALE_AFTER_MS,
  readBetaVpsMetrics,
} from "./beta-administration";

describe("private beta administration persistence", () => {
  it("round-trips separate player metadata, admission state and an expiring announcement", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-beta-admin-"));
    const path = join(dir, "accounts.sqlite");
    type Snapshot = { settings: { limit: number }; queues: string[] };
    let store: BetaAdministrationStore<Snapshot> | undefined;
    try {
      store = new BetaAdministrationStore<Snapshot>(path);
      expect(store.readAccount("demo")).toEqual({ note: "", priority: false });
      expect(store.loadAdmission()).toBeUndefined();
      expect(store.rememberBuild("12433")).toBeUndefined();
      expect(store.rememberBuild("12433")).toBe("12433");
      store.updateAccount("demo", { note: "synthetische private Notiz" });
      store.updateAccount("demo", { priority: true });
      store.updateAccount("other", { note: "getrennt" });
      store.saveAdmission({ settings: { limit: 19 }, queues: ["demo"] });
      store.saveAnnouncement({
        text: "Test der Wiederöffnung",
        deadlineAt: 12_000,
        important: true,
      });
      store.close();
      store = new BetaAdministrationStore<Snapshot>(path);

      expect(store.readAccount("demo")).toEqual({
        note: "synthetische private Notiz",
        priority: true,
      });
      expect(store.readAccount("other")).toEqual({
        note: "getrennt",
        priority: false,
      });
      store.forgetAccount("demo");
      expect(store.readAccount("demo")).toEqual({ note: "", priority: false });
      expect(store.readAccount("other").note).toBe("getrennt");
      expect(store.loadAdmission()).toEqual({
        settings: { limit: 19 },
        queues: ["demo"],
      });
      expect(() => store!.rememberBuild("unknown")).toThrow(
        "beta_release_build_invalid",
      );
      expect(store.rememberBuild("12434")).toBe("12433");
      expect(store.rememberBuild("12434")).toBe("12434");
      expect(store.readAnnouncement(11_999)?.important).toBe(true);
      expect(store.readAnnouncement(12_000)).toBeNull();
      store.saveAnnouncement(null);
      expect(store.readAnnouncement(1)).toBeNull();
      expect(() =>
        store!.updateAccount("demo", { note: "x".repeat(2001) }),
      ).toThrow("beta_account_metadata_invalid");
      expect(() =>
        store!.saveAnnouncement({
          text: " ",
          deadlineAt: null,
          important: false,
        }),
      ).toThrow("beta_server_announcement_invalid");
    } finally {
      store?.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it.each(["memory", "sqlite"] as const)(
    "authenticates administration, revokes sessions, preserves invite notes (%s)",
    async (engine) => {
      const dir = await mkdtemp(join(tmpdir(), "netgrid-beta-accounts-"));
      let now = "2026-12-21T07:00:00.000Z";
      const storage =
        engine === "sqlite"
          ? new SqliteAccountStorage({ dbPath: join(dir, "accounts.sqlite") })
          : new InMemoryAccountStorage();
      const auth = new AccountAuthService(storage, {
        now: () => now,
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      });
      try {
        const admin = await auth.sessions.createAccount({
          loginName: "control",
          displayName: "Control",
          role: "admin",
        });
        const adminSession = await auth.sessions.createSession({
          accountId: admin.accountId,
        });
        const invite = await auth.createInvite({
          createdByAccountId: admin.accountId,
          note: "Einladungsnotiz bleibt",
        });
        const player = await auth.acceptInvite({
          inviteToken: invite.inviteToken,
          loginName: "player",
          password: "A synthetic password only",
        });
        expect(player).toBeDefined();
        const playerId = player!.account.accountId;
        expect(
          await storage.verifyEmail(
            playerId,
            (await storage.loadAccount(playerId))!.credentialVersion,
            "player@example.test",
            now,
          ),
        ).toBe(true);
        now = "2026-12-21T08:00:00.000Z";
        const tabs = await Promise.all(
          [0, 1].map(() =>
            auth.sessions.createSession({ accountId: playerId }),
          ),
        );
        const startedAt = now;
        now = "2026-12-21T08:07:00.000Z";
        expect((await auth.authenticateSession(tabs[0]!.sessionToken)).ok).toBe(
          true,
        );
        const listed = await auth.listBetaAdministrationAccounts(
          admin.accountId,
        );
        const account = listed?.find((row) => row.accountId === playerId);
        expect(account).toEqual({
          accountId: playerId,
          loginName: "player",
          displayName: "player",
          status: "active",
          role: "user",
          createdAt: "2026-12-21T07:00:00.000Z",
          email: "player@example.test",
          lastLoginAt: startedAt,
          sessionStartedAt: startedAt,
        });
        expect(
          listed?.find((row) => row.accountId === admin.accountId)?.email,
        ).toBeNull();
        expect(
          await auth.listBetaAdministrationAccounts(playerId),
        ).toBeUndefined();
        expect(
          await auth.endBetaAccountSessions(playerId, playerId),
        ).toBeUndefined();
        expect(
          await auth.setBetaAccountBlocked(
            admin.accountId,
            admin.accountId,
            true,
          ),
        ).toBeUndefined();
        expect(
          await auth.endBetaAccountSessions(admin.accountId, playerId),
        ).toEqual({ status: "active", revokedSessions: 3 });
        for (const tab of tabs)
          expect((await auth.authenticateSession(tab.sessionToken)).ok).toBe(
            false,
          );
        expect(
          (await auth.authenticateSession(adminSession.sessionToken)).ok,
        ).toBe(true);
        expect(
          (await auth.listBetaAdministrationAccounts(admin.accountId))?.find(
            (row) => row.accountId === playerId,
          )?.sessionStartedAt,
        ).toBeNull();
        const newSession = await auth.sessions.createSession({
          accountId: playerId,
        });
        expect(
          (await auth.authenticateSession(newSession.sessionToken)).ok,
        ).toBe(true);
        expect(
          await auth.setBetaAccountBlocked(admin.accountId, playerId, true),
        ).toEqual({ status: "disabled", revokedSessions: 1 });
        expect(
          (await auth.authenticateSession(newSession.sessionToken)).ok,
        ).toBe(false);
        await expect(
          auth.sessions.createSession({ accountId: playerId }),
        ).rejects.toThrow("account_unavailable");
        expect(
          await auth.setBetaAccountBlocked(admin.accountId, playerId, false),
        ).toEqual({ status: "active", revokedSessions: 0 });
        const nextLogin = await auth.sessions.createSession({
          accountId: playerId,
        });
        expect(
          (await auth.authenticateSession(nextLogin.sessionToken)).ok,
        ).toBe(true);
        expect(
          await auth.listRegistrationInvites(admin.accountId),
        ).toMatchObject([
          { note: "Einladungsnotiz bleibt", status: "registered" },
        ]);
      } finally {
        auth.close();
        await rm(dir, { recursive: true, force: true });
      }
    },
  );

  it("reads only the newest VPS sample and preserves missing measurements", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-beta-metrics-"));
    const path = join(dir, "history.sqlite");
    try {
      expect(readBetaVpsMetrics(path)).toBeNull();
      await expect(stat(path)).rejects.toMatchObject({ code: "ENOENT" });
      const db = new DatabaseSync(path);
      try {
        expect(readBetaVpsMetrics(path)).toBeNull();
        db.exec(
          "CREATE TABLE samples(at INTEGER PRIMARY KEY, cpu_pct REAL, ram_used_mib REAL, ram_total_mib REAL)",
        );
        expect(readBetaVpsMetrics(path)).toBeNull();
        db.exec(
          "INSERT INTO samples VALUES(30, 50, 512, 2048), (60, NULL, 0, 2048)",
        );
      } finally {
        db.close();
      }
      expect(readBetaVpsMetrics(path, 60_001)).toEqual({
        measuredAt: 60_000,
        cpuPercent: null,
        ramUsedMiB: 0,
        ramTotalMiB: 2048,
        stale: false,
      });
      expect(
        readBetaVpsMetrics(path, 60_000 + BETA_METRICS_STALE_AFTER_MS)?.stale,
      ).toBe(true);
      expect(readBetaVpsMetrics(path, 59_999)?.stale).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
