import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
  validateNewAccountPassword,
} from "./account-password";
import {
  InMemoryAccountStorage,
  SqliteAccountStorage,
} from "./account-session";

describe("AccountAuthService", () => {
  it("creates beta players atomically in SQLite and rechecks the switch before commit", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-self-registration-"));
    const store = new SqliteAccountStorage({
      dbPath: join(dir, "accounts.sqlite"),
    });
    const auth = new AccountAuthService(store, {
      tokenSalt: "isolated-self-registration",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const input = {
      loginName: "Visitor",
      displayName: "Visitor",
      password: "A private test password 2026",
    };
    try {
      let checks = 0;
      await expect(
        auth.registerBetaPlayer(input, () => ++checks === 1),
      ).rejects.toThrow("beta_registration_closed");
      expect(await store.listAccounts()).toHaveLength(0);
      const attempts = await Promise.allSettled([
        auth.registerBetaPlayer(input, () => true),
        auth.registerBetaPlayer(input, () => true),
      ]);
      expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
      await expect(
        auth.registerBetaPlayer({ ...input, loginName: "Second" }, () => true),
      ).rejects.toThrow("display_name_unavailable");
      expect(await store.listAccounts()).toHaveLength(1);
      expect(await auth.login(input)).toMatchObject({
        account: { role: "user" },
      });
    } finally {
      auth.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("persists only confirmed mail, enforces uniqueness and invalidates competing resets in SQLite", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-confirmed-email-"));
    const dbPath = join(dir, "test.sqlite");
    let time = Date.now();
    const options = {
      tokenSalt: "synthetic-email-test",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      now: () => new Date(time).toISOString(),
    };
    let storage = new SqliteAccountStorage({ dbPath });
    let service = new AccountAuthService(storage, options);
    const email = "player@example.org";
    const password = "Eine sichere neue Passphrase";
    let token = "";
    try {
      const admin = await service.bootstrapAdmin({
        loginName: "Chef",
        displayName: "Chef",
        password,
      });
      const { inviteToken } = await service.createInvite({
        createdByAccountId: admin.account.accountId,
      });
      service.enableEmail(async (m) => {
        if (m.kind === "verify") token = m.token;
      });
      const send = () =>
        service.email!.registration(
          service.sessions.hashOneTimeToken("invite", inviteToken),
          email,
        );
      await send();
      const accept = () =>
        service.acceptInvite({
          inviteToken: "",
          verificationToken: token,
          loginName: "Gast",
          password,
        });
      time += 31 * 60_000;
      expect(await accept()).toBeUndefined();
      expect(await service.inspectInvite(inviteToken)).toBeDefined();
      await send();
      const player = await accept();
      expect(player).toBeDefined();
      const id = player!.account.accountId;
      service.close();
      storage = new SqliteAccountStorage({ dbPath });
      service = new AccountAuthService(storage, options);
      expect(await storage.emailOwner(email)).toBe(id);
      expect(await service.exportAccount(id)).toMatchObject({
        verifiedEmail: email,
      });
      const owner = await storage.loadAccount(admin.account.accountId);
      expect(
        await storage.verifyEmail(
          owner!.accountId,
          owner!.credentialVersion,
          email,
          options.now(),
        ),
      ).toBe(false);
      const reset = () => service.createResetToken({ loginName: "Gast" });
      const a = await reset(),
        b = await reset();
      const newPassword = "Neue ausreichend lange Passphrase";
      expect(
        await service.acceptReset({ resetToken: a!.resetToken, newPassword }),
      ).toBe(true);
      expect(
        await service.acceptReset({ resetToken: b!.resetToken, newPassword }),
      ).toBe(false);
      const c = await reset();
      expect(
        await service.changePassword({
          accountId: id,
          currentPassword: newPassword,
          newPassword: password,
        }),
      ).toBe(true);
      expect(
        await service.acceptReset({ resetToken: c!.resetToken, newPassword }),
      ).toBe(false);
      expect(
        await service.deleteAccount({
          accountId: id,
          currentPassword: password,
        }),
      ).toBe(true);
      expect(await storage.emailOwner(email)).toBeUndefined();
    } finally {
      service.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("rejects expired, exhausted and pre-password-change profile codes", async () => {
    let time = Date.now();
    const service = new AccountAuthService(new InMemoryAccountStorage(), {
      now: () => new Date(time).toISOString(),
      tokenSalt: "synthetic-profile-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    try {
      const password = "Ein ausreichend langes Kennwort";
      const {
        account: { accountId: id },
      } = await service.createAccountWithPassword({
        loginName: "Ari",
        displayName: "Ari",
        password,
      });
      let code = "";
      service.enableEmail(async (m) => {
        if (m.kind === "bind") code = m.token;
      });
      const send = async () => {
        code = "";
        expect(
          await service.requestBinding(id, password, "ari@example.org"),
        ).toBe(true);
        await new Promise<void>((resolve) => setImmediate(resolve));
        expect(code).toMatch(/^\d{8}$/);
      };
      const confirm = () => service.email!.confirm(id, code);
      await send();
      time += 15 * 60_000;
      expect(await confirm()).toBe(false);
      await send();
      for (let n = 0; n < 5; n++)
        expect(
          await service.email!.confirm(
            id,
            code === "00000000" ? "00000001" : "00000000",
          ),
        ).toBe(false);
      expect(await confirm()).toBe(false);
      time += 60_000;
      await send();
      expect(
        await service.changePassword({
          accountId: id,
          currentPassword: password,
          newPassword: "Ein neues langes Kennwort",
        }),
      ).toBe(true);
      expect(await confirm()).toBe(false);
      expect(await service.verifiedEmail(id)).toBeUndefined();
    } finally {
      service.close();
    }
  });

  it("stores the verified address of a registration without an invitation", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-self-registration-"));
    const service = new AccountAuthService(
      new SqliteAccountStorage({ dbPath: join(dir, "test.sqlite") }),
      {
        tokenSalt: "synthetic-self-registration",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      },
    );
    try {
      const tokens: string[] = [];
      service.enableEmail(async (m) => {
        if (m.kind === "verify") tokens.push(m.token);
      });
      const email = "nova@example.org";
      await service.email!.registration(undefined, email);
      const register = (loginName: string, verificationToken?: string) =>
        service.registerBetaPlayer(
          {
            loginName,
            password: "Eine sichere neue Passphrase",
            ...(verificationToken ? { verificationToken } : {}),
          },
          () => true,
        );
      await expect(register("Nova")).rejects.toThrow(
        "beta_registration_closed",
      );
      expect(
        await service.acceptInvite({
          inviteToken: "",
          verificationToken: tokens[0]!,
          loginName: "Nova",
          password: "Eine sichere neue Passphrase",
        }),
      ).toBeUndefined();
      const player = await register("Nova", tokens[0]);
      expect(await service.verifiedEmail(player!.account.accountId)).toBe(
        email,
      );
      expect(await register("Nova2", tokens[0])).toBeUndefined();
    } finally {
      service.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("invalidates undelivered proofs and limits retries without spending an invite", async () => {
    let time = Date.now();
    const service = new AccountAuthService(new InMemoryAccountStorage(), {
      now: () => new Date(time).toISOString(),
      tokenSalt: "synthetic-proof-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    try {
      const { inviteToken } = await service.createInvite({
        createdByAccountId: "admin",
      });
      const tokens: string[] = [];
      service.enableEmail(async (m) => {
        if (m.kind !== "verify") throw Error("unexpected mail");
        tokens.push(m.token);
        if (tokens.length === 1) throw Error("synthetic SMTP failure");
      });
      const send = () =>
        service.email!.registration(
          service.sessions.hashOneTimeToken("invite", inviteToken),
          "test@example.org",
        );
      await expect(send()).rejects.toThrow("synthetic SMTP failure");
      expect(service.email!.registrationProof(tokens[0]!)).toBeUndefined();
      await send();
      expect(tokens).toHaveLength(1);
      expect(await service.inspectInvite(inviteToken)).toBeDefined();
      for (let n = 0; n < 5; n++) {
        time += 60_000;
        await send();
      }
      expect(tokens).toHaveLength(4);
      expect(service.email!.registrationProof(tokens[1]!)).toBeUndefined();
      expect(service.email!.registrationProof(tokens.at(-1)!)).toBeDefined();
    } finally {
      service.close();
    }
  });
  it("keeps the original open link across the upgrade without reviving old links", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-invite-upgrade-"));
    const dbPath = join(dir, "test.sqlite");
    const options = {
      tokenSalt: "synthetic-invite-upgrade",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    };
    let auth = new AccountAuthService(
      new SqliteAccountStorage({ dbPath }),
      options,
    );
    const password = "Only for synthetic registrations";
    try {
      const { account } = await auth.bootstrapAdmin({
        loginName: "control",
        displayName: "Control",
        password,
      });
      const ids = ["valid", "expired", "blocked", "used"];
      const hashes = ids.map((token) =>
        auth.sessions.hashOneTimeToken("invite", token),
      );
      auth.close();
      const db = new DatabaseSync(dbPath);
      try {
        db.exec(
          "ALTER TABLE account_registration_invites RENAME TO fresh_invites; CREATE TABLE account_registration_invites (invite_id TEXT PRIMARY KEY,invite_token_hash TEXT NOT NULL UNIQUE,created_by_account_id TEXT NOT NULL REFERENCES accounts(account_id),created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT, revoked_at TEXT)",
        );
        ids.forEach((id, index) =>
          db
            .prepare(
              "INSERT INTO account_registration_invites VALUES(?,?,?,?,?,?,?)",
            )
            .run(
              id,
              hashes[index]!,
              account.accountId,
              "2026-01-01T00:00:00.000Z",
              id === "expired"
                ? "2000-01-01T00:00:00.000Z"
                : "2099-01-01T00:00:00.000Z",
              id === "used" ? "2026-01-01T01:00:00.000Z" : null,
              id === "blocked" ? "2026-01-01T01:00:00.000Z" : null,
            ),
        );
      } finally {
        db.close();
      }
      auth = new AccountAuthService(
        new SqliteAccountStorage({ dbPath }),
        options,
      );
      expect(await auth.inspectInvite("valid")).toEqual({ expiresAt: null });
      for (const token of ids.slice(1))
        expect(await auth.inspectInvite(token)).toBeUndefined();
      auth.close();
      auth = new AccountAuthService(
        new SqliteAccountStorage({ dbPath }),
        options,
      );
      const accepted = await auth.acceptInvite({
        inviteToken: "valid",
        loginName: "Nordlicht",
        password,
      });
      expect(accepted?.account.loginName).toBe("Nordlicht");
      expect(await auth.inspectInvite("valid")).toBeUndefined();
    } finally {
      auth.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("issues independent unnamed codes and claims each once with the player's chosen name", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-invite-test-"));
    const sqlite = new SqliteAccountStorage({
      dbPath: join(dir, "test.sqlite"),
    });
    try {
      for (const storage of [sqlite, new InMemoryAccountStorage()]) {
        let now = "2026-12-01T10:00:00.000Z";
        const service = new AccountAuthService(storage, {
          tokenSalt: "synthetic-invite-test",
          passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
          now: () => now,
        });
        const password = "Only for the synthetic accounts";
        const admin = await service.bootstrapAdmin({
          loginName: "control",
          displayName: "Control",
          password,
        });
        const codes = await Promise.all(
          Array.from({ length: 12 }, () =>
            service.createInvite({
              createdByAccountId: admin.account.accountId,
            }),
          ),
        );
        expect(new Set(codes.map((x) => x.inviteToken)).size).toBe(12);
        expect(await storage.countAccounts()).toBe(1);
        const accept = (i: number, loginName: string, pass = password) =>
          service.acceptInvite({
            inviteToken: codes[i]!.inviteToken,
            loginName,
            password: pass,
          });
        await expect(accept(0, "CONTROL")).rejects.toThrow(
          "login_name_unavailable",
        );
        await expect(accept(0, "x")).rejects.toThrow("login_name_invalid");
        await expect(accept(0, "Sonne", "short")).rejects.toThrow(
          "account_password_too_short",
        );
        const result = await accept(0, "Sonne");
        expect(result?.account).toMatchObject({
          role: "user",
          displayName: "Sonne",
          loginName: "Sonne",
        });
        expect((await service.login({ loginName: "sonne", password })).ok).toBe(
          true,
        );
        expect(await accept(0, "Mond")).toBeUndefined();
        const races = await Promise.all([accept(1, "Blau"), accept(1, "Grün")]);
        expect(races.filter(Boolean)).toHaveLength(1);
        expect(await storage.countAccounts()).toBe(3);
        const names = await Promise.allSettled([
          accept(2, "Mars"),
          accept(3, "mars"),
        ]);
        expect(names.filter((x) => x.status === "fulfilled")).toHaveLength(1);
        expect(
          await accept(names[0]?.status === "rejected" ? 2 : 3, "Venus"),
        ).toBeDefined();
        now = "2040-12-04T10:00:00.000Z";
        expect((await accept(4, "Erde"))?.account.loginName).toBe("Erde");
        const adminId = admin.account.accountId;
        const invitation = await service.createInvite({
          createdByAccountId: adminId,
          note: "  Für Janosch  ",
        });
        const { inviteId, inviteToken } = invitation;
        const change = (
          expectedStatus: string,
          action: "block" | "unblock" | "delete",
        ) =>
          service.manageRegistrationInvite({
            inviteId,
            adminId,
            expectedStatus,
            action,
          });
        const list = () => service.listRegistrationInvites(adminId);
        expect(await service.listRegistrationInvites("other")).toEqual([]);
        expect((await list())[0]).toMatchObject({
          inviteId,
          note: "Für Janosch",
          status: "open",
          loginName: null,
        });
        expect(JSON.stringify(await list())).not.toContain(inviteToken);
        expect(await service.inspectInvite(inviteToken)).toEqual({
          expiresAt: null,
        });
        await change("open", "block");
        expect(
          await service.acceptInvite({
            inviteToken,
            loginName: "Polaris",
            password,
          }),
        ).toBeUndefined();
        await change("blocked", "unblock");
        const player = await service.acceptInvite({
          inviteToken,
          loginName: "Polaris",
          password,
        });
        if (!player) throw Error("registration_failed");
        expect(await change("open", "delete")).toBeUndefined();
        expect((await list())[0]).toMatchObject({
          status: "registered",
          loginName: "Polaris",
          usedAt: now,
          createdAt: now,
        });
        const reset = await service.createResetToken({ loginName: "Polaris" });
        await change("registered", "block");
        expect((await list())[0]?.status).toBe("suspended");
        expect(
          (await service.authenticateSession(player.session.sessionToken)).ok,
        ).toBe(false);
        expect(
          (await service.login({ loginName: "Polaris", password })).ok,
        ).toBe(false);
        expect(
          await service.acceptReset({
            resetToken: reset!.resetToken,
            newPassword: password,
          }),
        ).toBe(false);
        await change("suspended", "unblock");
        expect(
          (await service.authenticateSession(player.session.sessionToken)).ok,
        ).toBe(false);
        expect(
          (await service.login({ loginName: "Polaris", password })).ok,
        ).toBe(true);
        expect(await service.inspectInvite(inviteToken)).toBeUndefined();
        expect(await change("registered", "delete")).toEqual({
          deletedAccountId: player.account.accountId,
        });
        expect((await list()).some((i) => i.inviteId === inviteId)).toBe(false);
        expect(
          await storage.loadPasswordCredential(player.account.accountId),
        ).toBeUndefined();
        expect(
          (await storage.loadAccount(player.account.accountId))?.status,
        ).toBe("deleted");
        expect(
          await service.manageRegistrationInvite({
            adminId,
            inviteId: codes[5]!.inviteId,
            expectedStatus: "open",
            action: "delete",
          }),
        ).toBeDefined();
        expect(await accept(5, "Saturn")).toBeUndefined();
        expect((await storage.loadAccount(adminId))?.status).toBe("active");
      }
    } finally {
      sqlite.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("bootstraps one admin, persists only password hashes, and logs in with a revocable session", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-account-password-"));
    const dbPath = join(dir, "netgrid.sqlite");
    const storage = new SqliteAccountStorage({
      dbPath,
      backupDir: join(dir, "backups"),
    });
    let db: DatabaseSync | undefined;
    try {
      const service = new AccountAuthService(storage, {
        tokenSalt: "account-auth-test-token-salt",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
        now: () => "2026-07-18T08:00:00.000Z",
      });
      const created = await service.bootstrapAdmin({
        loginName: "Ludwig.Admin",
        displayName: "Ludwig",
        password: "Sehr langes Testpasswort 2026",
        deviceLabel: "Desktop",
      });

      expect(created.account).toMatchObject({
        loginName: "Ludwig.Admin",
        displayName: "Ludwig",
        role: "admin",
      });
      await expect(
        service.bootstrapAdmin({
          loginName: "Zweiter.Admin",
          displayName: "Zweiter Admin",
          password: "Noch ein sehr langes Testpasswort",
        }),
      ).rejects.toThrow("account_bootstrap_closed");

      db = new DatabaseSync(dbPath, { readOnly: true });
      const raw = JSON.stringify({
        accounts: db.prepare("SELECT * FROM accounts").all(),
        credentials: db
          .prepare("SELECT * FROM account_password_credentials")
          .all(),
        sessions: db.prepare("SELECT * FROM account_sessions").all(),
      });
      expect(raw).not.toContain("Sehr langes Testpasswort 2026");
      expect(raw).not.toContain(created.session.sessionToken);
      expect(raw).not.toContain(created.session.csrfToken);
      expect(raw).toMatch(/password_hash/);

      const login = await service.login({
        loginName: "ludwig.admin",
        password: "Sehr langes Testpasswort 2026",
      });
      expect(login.ok).toBe(true);
      expect(
        await service.login({
          loginName: "ludwig.admin",
          password: "Falsches sehr langes Passwort",
        }),
      ).toEqual({
        ok: false,
        errorCode: "invalid_credentials",
      });
      expect(
        await service.login({
          loginName: "unbekannter.user",
          password: "Falsches sehr langes Passwort",
        }),
      ).toEqual({
        ok: false,
        errorCode: "invalid_credentials",
      });
      if (login.ok) {
        expect(
          await service.authenticateSession(login.session.sessionToken),
        ).toMatchObject({ ok: true });
        expect(
          await service.verifyCsrf(
            login.session.sessionToken,
            login.session.csrfToken,
          ),
        ).toBe(true);
        await service.sessions.revokeSessionByToken(login.session.sessionToken);
        expect(
          await service.authenticateSession(login.session.sessionToken),
        ).toEqual({ ok: false, errorCode: "session_revoked" });
      }
    } finally {
      db?.close();
      storage.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("normalizes login names, rejects duplicates, and applies the password policy", async () => {
    const service = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "account-policy-test",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      now: () => "2026-07-18T09:00:00.000Z",
    });
    await service.createAccountWithPassword({
      loginName: "Spieler.Eins",
      displayName: "SpielerEins",
      password: "Ein ausreichend langes Passwort",
    });
    await expect(
      service.createAccountWithPassword({
        loginName: "spieler.eins",
        displayName: "AndereName",
        password: "Noch ein ausreichend langes Passwort",
      }),
    ).rejects.toThrow("login_name_unavailable");
    expect(() =>
      validateNewAccountPassword("viel zu kurz", "spieler.eins"),
    ).toThrow("account_password_too_short");
    expect(() =>
      validateNewAccountPassword("passwordpassword", "spieler.eins"),
    ).toThrow("account_password_blocked");
    expect(() =>
      validateNewAccountPassword(
        "Mein NETGRID Passwort ist lang",
        "spieler.eins",
      ),
    ).toThrow("account_password_blocked");
    expect(validateNewAccountPassword("Lange Passphrase mit Umlaut ä")).toBe(
      "Lange Passphrase mit Umlaut ä",
    );
  });

  it("changes a password, increments the credential version, and revokes every old session", async () => {
    const storage = new InMemoryAccountStorage();
    let now = "2026-07-18T10:00:00.000Z";
    const service = new AccountAuthService(storage, {
      tokenSalt: "account-password-change-test",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      now: () => now,
    });
    const created = await service.createAccountWithPassword({
      loginName: "runner.one",
      displayName: "RunnerOne",
      password: "Altes ausreichend langes Passwort",
    });
    const second = await service.login({
      loginName: "runner.one",
      password: "Altes ausreichend langes Passwort",
    });
    expect(second.ok).toBe(true);

    now = "2026-07-18T10:05:00.000Z";
    await expect(
      service.changePassword({
        accountId: created.account.accountId,
        currentPassword: "Altes ausreichend langes Passwort",
        newPassword: "Neues noch längeres Passwort 2026",
      }),
    ).resolves.toBe(true);
    expect(
      await service.authenticateSession(created.session.sessionToken),
    ).toEqual({ ok: false, errorCode: "session_revoked" });
    if (second.ok)
      expect(
        await service.authenticateSession(second.session.sessionToken),
      ).toEqual({ ok: false, errorCode: "session_revoked" });
    expect(
      await service.login({
        loginName: "runner.one",
        password: "Altes ausreichend langes Passwort",
      }),
    ).toEqual({
      ok: false,
      errorCode: "invalid_credentials",
    });
    expect(
      (
        await service.login({
          loginName: "runner.one",
          password: "Neues noch längeres Passwort 2026",
        })
      ).ok,
    ).toBe(true);
    expect(
      (await storage.loadAccount(created.account.accountId))?.credentialVersion,
    ).toBe(2);
  });
});
