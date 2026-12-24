import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_SESSION_LAST_SEEN_INTERVAL_MS,
  AccountSessionService,
  InMemoryAccountStorage,
  SqliteAccountStorage,
} from "./account-session";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

describe("AccountSessionService", () => {
  it("persists account session tokens only as hashes and returns redacted self views", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-account-session-"));
    const dbPath = join(dir, "accounts.sqlite");
    const storage = new SqliteAccountStorage({ dbPath });
    let db: DatabaseSync | undefined;
    try {
      const service = new AccountSessionService(storage, {
        tokenSalt: "account-session-test-salt",
        now: () => "2026-05-17T10:00:00.000Z",
      });
      await service.createAccount({
        accountId: "acct_ludwig",
        loginName: "Ludwig.Admin",
        displayName: "Ludwig",
        role: "admin",
      });

      const created = await service.createSession({
        accountId: "acct_ludwig",
        sessionToken: "raw-account-session-token",
        csrfToken: "raw-account-csrf-token",
        deviceLabel: "Laptop",
      });

      db = new DatabaseSync(dbPath, { readOnly: true });
      const storedSession = db
        .prepare(
          "SELECT session_token_hash AS sessionTokenHash FROM account_sessions WHERE account_id = ?",
        )
        .get("acct_ludwig") as { sessionTokenHash: string } | undefined;
      expect(storedSession?.sessionTokenHash).toMatch(/^sha256:[a-f0-9]{64}$/);
      expect(storedSession?.sessionTokenHash).not.toContain(
        created.sessionToken,
      );
      expect(
        JSON.stringify(db.prepare("SELECT * FROM account_sessions").all()),
      ).not.toContain(created.sessionToken);
      expect(
        JSON.stringify(db.prepare("SELECT * FROM account_sessions").all()),
      ).not.toContain(created.csrfToken);

      const authenticated = await service.authenticateSessionToken(
        created.sessionToken,
      );
      expect(authenticated.ok).toBe(true);
      expect(JSON.stringify(authenticated)).not.toContain(created.sessionToken);
      expect(JSON.stringify(authenticated)).not.toContain("sessionTokenHash");
      if (authenticated.ok) {
        expect(authenticated.account).toEqual({
          accountId: "acct_ludwig",
          loginName: "Ludwig.Admin",
          displayName: "Ludwig",
          status: "active",
          role: "admin",
          createdAt: "2026-05-17T10:00:00.000Z",
          updatedAt: "2026-05-17T10:00:00.000Z",
        });
        expect(authenticated.session).toMatchObject({
          accountId: "acct_ludwig",
          deviceLabel: "Laptop",
        });
      }
      await expect(
        service.verifyCsrfToken(created.sessionToken, created.csrfToken),
      ).resolves.toBe(true);
      await expect(
        service.verifyCsrfToken(created.sessionToken, "wrong-csrf-token"),
      ).resolves.toBe(false);
      const restoredCsrfToken = await service.restoreCsrfToken(
        created.sessionToken,
      );
      const concurrentlyRestoredCsrfToken = await service.restoreCsrfToken(
        created.sessionToken,
      );
      expect(restoredCsrfToken).toBeTruthy();
      expect(restoredCsrfToken).not.toBe(created.csrfToken);
      expect(concurrentlyRestoredCsrfToken).toBe(restoredCsrfToken);
      await expect(
        service.verifyCsrfToken(created.sessionToken, created.csrfToken),
      ).resolves.toBe(false);
      await expect(
        service.verifyCsrfToken(created.sessionToken, restoredCsrfToken ?? ""),
      ).resolves.toBe(true);
    } finally {
      db?.close();
      storage.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("keeps revoked sessions revoked across stale writes and isolates other players", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-account-replace-"));
    const sqlite = new SqliteAccountStorage({
      dbPath: join(dir, "accounts.sqlite"),
    });
    try {
      for (const storage of [sqlite, new InMemoryAccountStorage()]) {
        const service = new AccountSessionService(storage, {
          tokenSalt: "synthetic-replacement-test",
        });
        const player = { accountId: "acct_first" };
        const other = { accountId: "acct_other" };
        await service.createAccount({ ...player, displayName: "First" });
        await service.createAccount({ ...other, displayName: "Other" });
        const a = await service.createSession(player);
        const b = await service.createSession(player);
        const c = await service.createSession(other);
        const stale = await storage.loadSession(a.session.sessionId);
        if (!stale) throw Error("missing_fixture");
        expect(await service.isSessionActive(stale.sessionId)).toBe(true);
        const current = await service.createSession({
          ...player,
          replaceOthers: true,
        });
        await storage.saveSession(stale);
        for (const old of [a, b]) {
          expect(await service.isSessionActive(old.session.sessionId)).toBe(
            false,
          );
          expect(
            (await service.authenticateSessionToken(old.sessionToken)).ok,
          ).toBe(false);
        }
        for (const valid of [current, c])
          expect(await service.isSessionActive(valid.session.sessionId)).toBe(
            true,
          );
      }
    } finally {
      sqlite.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("keeps repeated session checks read-only and still enforces expiry and revocation", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-account-last-seen-"));
    const sqlite = new SqliteAccountStorage({
      dbPath: join(dir, "accounts.sqlite"),
    });
    try {
      for (const storage of [sqlite, new InMemoryAccountStorage()]) {
        const start = Date.parse("2026-05-17T10:00:00.000Z");
        let now = start;
        const service = new AccountSessionService(storage, {
          tokenSalt: "account-session-test-salt",
          now: () => new Date(now).toISOString(),
        });
        await service.createAccount({
          accountId: "acct_seen",
          loginName: "Seen",
          displayName: "Seen",
        });
        const { sessionToken, session } = await service.createSession({
          accountId: "acct_seen",
          expiresAt: new Date(start + 600_000).toISOString(),
        });
        const lastSeenAt = async () =>
          (await storage.loadSession(session.sessionId))?.lastSeenAt;
        const save = vi.spyOn(storage, "saveSession");

        // Same sequence as GET /api/account/session behind auth_request.
        now = start + ACCOUNT_SESSION_LAST_SEEN_INTERVAL_MS - 1;
        for (let request = 0; request < 3; request += 1) {
          expect(
            (await service.authenticateSessionToken(sessionToken)).ok,
          ).toBe(true);
          const csrfToken = await service.restoreCsrfToken(sessionToken);
          await expect(
            service.verifyCsrfToken(sessionToken, csrfToken ?? ""),
          ).resolves.toBe(true);
        }
        expect(save).not.toHaveBeenCalled();
        expect(await lastSeenAt()).toBe(new Date(start).toISOString());

        now = start + ACCOUNT_SESSION_LAST_SEEN_INTERVAL_MS;
        await service.authenticateSessionToken(sessionToken);
        await service.restoreCsrfToken(sessionToken);
        expect(save).toHaveBeenCalledTimes(1);
        expect(await lastSeenAt()).toBe(new Date(now).toISOString());

        // A corrected system clock must not freeze the activity time.
        now -= 1;
        await service.authenticateSessionToken(sessionToken);
        expect(save).toHaveBeenCalledTimes(2);
        expect(await lastSeenAt()).toBe(new Date(now).toISOString());

        await service.revokeSession(session.sessionId);
        expect(await service.authenticateSessionToken(sessionToken)).toEqual({
          ok: false,
          errorCode: "session_revoked",
        });
        const expiring = await service.createSession({
          accountId: "acct_seen",
          expiresAt: new Date(now + 1).toISOString(),
        });
        now += 1;
        expect(
          await service.authenticateSessionToken(expiring.sessionToken),
        ).toEqual({ ok: false, errorCode: "session_expired" });
        save.mockRestore();
      }
    } finally {
      sqlite.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("revokes one account session and then all sessions for an account", async () => {
    const storage = new InMemoryAccountStorage();
    let now = "2026-05-17T11:00:00.000Z";
    const service = new AccountSessionService(storage, {
      tokenSalt: "account-session-revoke-salt",
      now: () => now,
    });
    await service.createAccount({
      accountId: "acct_runner",
      displayName: "Runner",
    });
    const first = await service.createSession({
      accountId: "acct_runner",
      sessionToken: "first-account-session",
    });
    const second = await service.createSession({
      accountId: "acct_runner",
      sessionToken: "second-account-session",
    });

    expect(
      (await service.authenticateSessionToken(first.sessionToken)).ok,
    ).toBe(true);
    expect(
      (await service.authenticateSessionToken(second.sessionToken)).ok,
    ).toBe(true);

    now = "2026-05-17T11:05:00.000Z";
    await expect(
      service.revokeSessionByToken(first.sessionToken),
    ).resolves.toBe(true);
    expect(await service.authenticateSessionToken(first.sessionToken)).toEqual({
      ok: false,
      errorCode: "session_revoked",
    });
    expect(
      (await service.authenticateSessionToken(second.sessionToken)).ok,
    ).toBe(true);

    now = "2026-05-17T11:10:00.000Z";
    await expect(service.revokeAllAccountSessions("acct_runner")).resolves.toBe(
      1,
    );
    expect(await service.authenticateSessionToken(second.sessionToken)).toEqual(
      { ok: false, errorCode: "session_revoked" },
    );
  });

  it("keeps account sessions separate from match capabilities and side payloads", async () => {
    const accountService = new AccountSessionService(
      new InMemoryAccountStorage(),
      {
        tokenSalt: "account-session-match-boundary",
        now: () => "2026-05-17T12:00:00.000Z",
      },
    );
    await accountService.createAccount({
      accountId: "acct_boundary",
      displayName: "Boundary",
    });
    const accountSession = await accountService.createSession({
      accountId: "acct_boundary",
      sessionToken: "account-session-cannot-play",
    });

    const matchService = new MultiplayerService(new InMemoryMatchStorage(), {
      tokenSalt: "match-token-salt",
    });
    const created = await matchService.createMatch({
      hostSide: "runner",
      playMode: "human_vs_ai",
      seed: "account-session-boundary",
    });
    if (!created.playerView) throw new Error("Missing active player view");
    const before = await matchService.loadForTest(created.matchId);
    const choice = before?.gameState.pendingChoice;
    const action = created.playerView.legalActions.find(
      (offer) => offer.type === "resolve_choice",
    );
    if (!before || !choice || !action)
      throw new Error("Missing bound setup action");
    const request = {
      matchId: created.matchId,
      side: "runner" as const,
      actionId: action.actionId,
      clientKnownMatchVersion: created.matchVersion,
      clientKnownStateVersion: created.playerView.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["keep"],
      },
      idempotencyKey: "account-session-token-is-not-match-session",
    };
    const denied = await matchService.submitAction({
      ...request,
      sessionToken: accountSession.sessionToken,
    });

    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error.code).toBe("unauthorized");
    expect(JSON.stringify(denied)).not.toContain(accountSession.sessionToken);
    expect(await matchService.loadForTest(created.matchId)).toEqual(before);

    const accepted = await matchService.submitAction({
      ...request,
      sessionToken: created.hostSessionToken,
    });
    expect(accepted).toMatchObject({
      ok: true,
      receipt: { stateVersionAfter: before.gameState.stateVersion + 1 },
    });
    expect(JSON.stringify(created)).not.toMatch(
      /acct_boundary|account-session-cannot-play|sessionTokenHash|accountId/,
    );
  });
});
