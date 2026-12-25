import { once } from "node:events";
import { WebSocket } from "ws";
import { describe, expect, it, vi } from "vitest";
import { SELF_REGISTRATION_MAILS_PER_HOUR } from "./account-email";
import type { AccountMailer } from "./invitation-mail";
import { IssueReporter } from "./issue-reporter";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import {
  type CreateMatchResult,
  InMemoryMatchStorage,
  MultiplayerService,
} from "./multiplayer";
import {
  AccountMatchStatisticsService,
  InMemoryAccountStatisticsStorage,
} from "./account-statistics";

const ORIGIN = "http://127.0.0.1:3100";
const ADMIN_PASSWORD = "Eine starke Admin-Passphrase 2026";

describe("closed account HTTP API", () => {
  it("restricts Linux update management to authenticated administrators with CSRF", async () => {
    const origin = "https://play.netgrid.example";
    const deploymentConfig = loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_internet",
      NETGRID_WEB_BASE_URL: origin,
      NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
      NETGRID_ALLOWED_ORIGINS: origin,
      NETGRID_TOKEN_SALT: "isolated-update-test-salt",
    } as NodeJS.ProcessEnv);
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "isolated-update-test-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const admin = await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: ADMIN_PASSWORD,
    });
    const query = vi.fn(async (command: Record<string, unknown>) => ({
      action: command.action,
    }));
    let held = false;
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage()),
      {
        accountAuth,
        deploymentConfig,
        webUpdates: { held: () => held, ready: () => held, query },
      },
    );
    const base = await listen(handle);
    try {
      const url = base + "/api/account/admin/web-update";
      expect((await fetch(url)).status).toBe(401);
      const response = await login(base, "admin", ADMIN_PASSWORD, origin);
      const headers = authHeaders(
        response.headers.get("set-cookie")!.split(";")[0]!,
        (await response.json()).csrfToken,
        origin,
      );
      const post = (h: Record<string, string>) =>
        fetch(url, {
          method: "POST",
          headers: h,
          body: JSON.stringify({ action: "schedule" }),
        });
      expect((await post({ ...headers, "x-netgrid-csrf": "" })).status).toBe(
        403,
      );
      const invite = await accountAuth.createInvite({
        createdByAccountId: admin.account.accountId,
      });
      const player = await fetch(
        base + "/api/account/invites/" + invite.inviteToken + "/accept",
        {
          method: "POST",
          headers: { origin, "content-type": "application/json" },
          body: JSON.stringify({
            loginName: "Berta",
            displayName: "Bea",
            password: "Eine sehr lange Testpassphrase",
          }),
        },
      );
      const guest = authHeaders(
        player.headers.get("set-cookie")!.split(";")[0]!,
        (await player.json()).csrfToken,
        origin,
      );
      expect((await post(guest)).status).toBe(403);
      expect((await fetch(url, { headers: guest })).status).toBe(403);
      expect(query).not.toHaveBeenCalled();
      expect(
        await (
          await fetch(base + "/api/account/web-update", { headers: guest })
        ).json(),
      ).toEqual({ action: "notice" });
      expect((await post(headers)).status).toBe(200);
      const socket = new WebSocket(base.replace("http:", "ws:") + "/ws", {
        origin,
        headers: { cookie: headers.cookie! },
      });
      await once(socket, "open");
      const closed = once(socket, "close");
      held = true;
      expect((await post(headers)).status).toBe(503);
      expect((await fetch(base + "/api/account/session")).status).toBe(401);
      expect(await (await fetch(base + "/health")).json()).toMatchObject({
        updateHeld: true,
      });
      await handle.close();
      expect((await closed)[0]).toBe(1012);
    } finally {
      if (handle.server.listening) await handle.close();
    }
  });
  it.each(["optional", "required"] as const)(
    "verifies private registrations and recovers confirmed addresses (%s)",
    async (mode) => {
      const origin = "https://play.netgrid.example";
      const deploymentConfig = loadDeploymentConfig({
        NETGRID_DEPLOYMENT_PROFILE: "private_internet",
        NETGRID_WEB_BASE_URL: origin,
        NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
        NETGRID_ALLOWED_ORIGINS: origin,
        NETGRID_TOKEN_SALT: "invitation-mail-test-salt",
      } as NodeJS.ProcessEnv);
      const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
        tokenSalt: "invitation-mail-test-salt",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      });
      const admin = await accountAuth.bootstrapAdmin({
        loginName: "admin",
        displayName: "Admin",
        password: ADMIN_PASSWORD,
      });
      const messages: Parameters<AccountMailer>[0][] = [];
      const handle = createNetgridHttpServer(
        new MultiplayerService(new InMemoryMatchStorage()),
        {
          accountAuth,
          deploymentConfig,
          accountMailer: {
            mode,
            send: async (m) => {
              messages.push(m);
            },
          },
        },
      );
      const base = await listen(handle);
      const post = (
        route: string,
        data: unknown,
        extra: Record<string, string> = {},
      ) =>
        fetch(base + "/api/account/" + route, {
          method: "POST",
          body: JSON.stringify(data),
          headers: { origin, "content-type": "application/json", ...extra },
        });
      try {
        expect(
          await (await fetch(base + "/api/account/access-policy")).json(),
        ).toMatchObject({ accountEmailMode: mode });
        const { inviteToken: token } = await accountAuth.createInvite({
          createdByAccountId: admin.account.accountId,
        });
        const email = "Test@example.org";
        const user = {
          loginName: "Sam",
          displayName: "Abendstern",
          password: "Eine ausreichend lange Passphrase",
        };
        if (mode === "required") {
          expect(
            (await post("invites/" + token + "/accept", user)).status,
          ).toBe(404);
        } else {
          const guest = await accountAuth.createInvite({
            createdByAccountId: admin.account.accountId,
          });
          const route = "invites/" + guest.inviteToken + "/accept";
          const input = { ...user, loginName: "Robin", displayName: "Morgenstern" };
          const result = await post(route, input);
          expect(result.status).toBe(200);
          const account = (await result.json()).account;
          expect(account).toMatchObject({
            loginName: "Robin",
            displayName: "Morgenstern",
          });
          expect(
            await accountAuth.verifiedEmail(account.accountId),
          ).toBeUndefined();
          expect((await post(route, input)).status).toBe(404);
          expect(
            (await login(base, input.loginName, input.password, origin)).status,
          ).toBe(200);
          expect(messages).toHaveLength(0);
        }
        expect(
          (
            await post(
              "email/verify",
              { token, email },
              { origin: "https://other.example" },
            )
          ).status,
        ).toBe(403);
        expect((await post("email/verify", { token, email })).status).toBe(202);
        await vi.waitFor(() => expect(messages).toHaveLength(1));
        expect(messages[0]).toMatchObject({
          kind: "verify",
          email: "test@example.org",
        });
        const proof = messages[0]!;
        if (proof.kind !== "verify") throw Error("missing proof");
        expect(await accountAuth.inspectInvite(token)).toBeDefined();
        expect(
          (await login(base, user.loginName, user.password, origin)).status,
        ).toBe(401);
        const activate = () =>
          post("email/activate", { token: proof.token, ...user });
        const toggleRegistration = async (registrationOpen: boolean) => {
          const response = await post(
            "beta/admin",
            { action: "configure", settings: { registrationOpen } },
            {
              cookie: `ng_account_session=${admin.session.sessionToken}`,
              "x-netgrid-csrf": admin.session.csrfToken,
            },
          );
          expect(response.status).toBe(200);
        };
        await toggleRegistration(false);
        expect((await post("email/verify", { token, email })).status).toBe(409);
        expect((await activate()).status).toBe(409);
        expect(messages).toHaveLength(1);
        await toggleRegistration(true);
        const enabled = await post(
          "beta/admin",
          { action: "configure", settings: { selfRegistrationOpen: true } },
          {
            cookie: `ng_account_session=${admin.session.sessionToken}`,
            "x-netgrid-csrf": admin.session.csrfToken,
          },
        );
        expect(enabled.status).toBe(200);
        expect(
          await (await fetch(base + "/api/account/access-policy")).json(),
        ).toMatchObject({ selfRegistrationOpen: true });
        const direct = await post("register", {
          loginName: "Direct",
          displayName: "Direct",
          password: user.password,
          email: "unconfirmed@example.org",
        });
        expect(direct.status).toBe(mode === "required" ? 409 : 201);
        if (direct.ok) {
          expect(
            await accountAuth.verifiedEmail(
              (await direct.json()).account.accountId,
            ),
          ).toBeUndefined();
        }
        expect(messages).toHaveLength(1);
        const taken = await post("email/activate", {
          token: proof.token,
          ...user,
          loginName: "ADMIN",
        });
        expect(taken.status).toBe(400);
        expect((await taken.json()).error.code).toBe("login_name_unavailable");
        const accepted = await activate();
        expect(accepted.status).toBe(200);
        const cookie = accepted.headers.get("set-cookie")!.split(";")[0]!;
        const payload = await accepted.text();
        expect(payload).not.toContain("example.org");
        expect(JSON.parse(payload).account).toMatchObject({
          loginName: "Sam",
          displayName: "Abendstern",
        });
        expect((await activate()).status).toBe(404);
        const forgot = async (address: string) => {
          const result = await post("email/forgot", { email: address });
          expect(result.status).toBe(202);
          return result.json();
        };
        expect(await forgot("missing@example.org")).toEqual(
          await forgot(email),
        );
        await forgot(email);
        await vi.waitFor(() => expect(messages).toHaveLength(2));
        const recovery = messages[1]!;
        if (recovery.kind !== "recover") throw Error("missing recovery");
        const newPassword = "Eine deutlich andere Passphrase";
        const reset = () =>
          post("resets/accept", { token: recovery.token, newPassword });
        expect((await reset()).status).toBe(200);
        expect((await reset()).status).toBe(404);
        expect(
          (await fetch(base + "/api/account/session", { headers: { cookie } }))
            .status,
        ).toBe(401);
        expect(
          (await login(base, user.loginName, user.password, origin)).status,
        ).toBe(401);
        expect(
          (await login(base, user.loginName, newPassword, origin)).status,
        ).toBe(200);
        expect(messages[2]).toEqual({
          kind: "changed",
          email: "test@example.org",
        });
        expect(messages).toHaveLength(3);
      } finally {
        await handle.close();
      }
    },
  );

  it.each(["off", "optional", "required"] as const)(
    "lets server control demand an address for new accounts (%s)",
    async (mode) => {
      const origin = "https://play.netgrid.example";
      const deploymentConfig = loadDeploymentConfig({
        NETGRID_DEPLOYMENT_PROFILE: "private_internet",
        NETGRID_WEB_BASE_URL: origin,
        NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
        NETGRID_ALLOWED_ORIGINS: origin,
        NETGRID_TOKEN_SALT: "email-switch-test-salt",
      } as NodeJS.ProcessEnv);
      const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
        tokenSalt: "email-switch-test-salt",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      });
      const admin = await accountAuth.bootstrapAdmin({
        loginName: "admin",
        displayName: "Admin",
        password: ADMIN_PASSWORD,
      });
      const messages: Parameters<AccountMailer>[0][] = [];
      const handle = createNetgridHttpServer(
        new MultiplayerService(new InMemoryMatchStorage()),
        {
          accountAuth,
          deploymentConfig,
          ...(mode === "off"
            ? {}
            : {
                accountMailer: {
                  mode,
                  send: async (message) => {
                    messages.push(message);
                  },
                },
              }),
        },
      );
      const base = await listen(handle);
      const adminHeaders = {
        cookie: `ng_account_session=${admin.session.sessionToken}`,
        "x-netgrid-csrf": admin.session.csrfToken,
      };
      const post = (
        route: string,
        data: unknown,
        extra: Record<string, string> = {},
      ) =>
        fetch(base + "/api/account/" + route, {
          method: "POST",
          body: JSON.stringify(data),
          headers: { origin, "content-type": "application/json", ...extra },
        });
      const configure = (settings: Record<string, boolean>) =>
        post("beta/admin", { action: "configure", settings }, adminHeaders);
      const policy = async () =>
        (await fetch(base + "/api/account/access-policy")).json();
      const invite = async () =>
        (
          await accountAuth.createInvite({
            createdByAccountId: admin.account.accountId,
          })
        ).inviteToken;
      const user = (name: string) => ({
        loginName: name,
        displayName: name,
        password: "Eine ausreichend lange Passphrase",
      });
      try {
        expect((await configure({ selfRegistrationOpen: true })).status).toBe(
          200,
        );
        const closed = await configure({ registrationWithoutEmailOpen: false });
        if (mode === "off") {
          expect(closed.status).toBe(409);
          expect(await policy()).toMatchObject({
            accountEmailMode: "off",
            selfRegistrationOpen: true,
          });
          return;
        }
        expect(closed.status).toBe(200);
        // The administration still sees what the server configuration allows.
        expect(await closed.json()).toMatchObject({
          accountEmailMode: mode,
          settings: { registrationWithoutEmailOpen: false },
        });
        expect(await policy()).toMatchObject({
          accountEmailMode: "required",
          selfRegistrationOpen: true,
        });
        expect((await post("register", user("Direct"))).status).toBe(409);
        const token = await invite();
        expect(
          (await post(`invites/${token}/accept`, user("Robin"))).status,
        ).toBe(404);
        expect(
          (await post("email/verify", { token, email: "robin@example.org" }))
            .status,
        ).toBe(202);
        await vi.waitFor(() => expect(messages).toHaveLength(1));
        const proof = messages[0]!;
        if (proof.kind !== "verify") throw Error("missing proof");
        expect(
          (
            await post("email/activate", {
              token: proof.token,
              ...user("Robin"),
            })
          ).status,
        ).toBe(200);

        expect(
          (await configure({ registrationWithoutEmailOpen: true })).status,
        ).toBe(200);
        // A required address stays required whatever the switch says.
        expect(await policy()).toMatchObject({
          accountEmailMode: mode,
          selfRegistrationOpen: true,
        });
        expect(
          (await post(`invites/${await invite()}/accept`, user("Sam"))).status,
        ).toBe(mode === "optional" ? 200 : 404);
      } finally {
        await handle.close();
      }
    },
  );

  it("opens registration without an invitation for verified addresses only", async () => {
    const origin = "https://play.netgrid.example";
    const deploymentConfig = loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_internet",
      NETGRID_WEB_BASE_URL: origin,
      NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
      NETGRID_ALLOWED_ORIGINS: origin,
      NETGRID_TRUST_PROXY_HEADERS: "true",
      NETGRID_TOKEN_SALT: "self-registration-test-salt",
    } as NodeJS.ProcessEnv);
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "self-registration-test-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const admin = await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: ADMIN_PASSWORD,
    });
    const messages: Parameters<AccountMailer>[0][] = [];
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage()),
      {
        accountAuth,
        deploymentConfig,
        accountMailer: {
          mode: "optional",
          send: async (message) => {
            messages.push(message);
          },
        },
      },
    );
    const base = await listen(handle);
    let client = 1;
    const post = (
      route: string,
      data: unknown,
      extra: Record<string, string> = {},
    ) =>
      fetch(base + "/api/account/" + route, {
        method: "POST",
        body: JSON.stringify(data),
        headers: {
          origin,
          "content-type": "application/json",
          "x-forwarded-for": `198.51.100.${client}`,
          ...extra,
        },
      });
    const configure = async (settings: Record<string, boolean>) =>
      expect(
        (
          await post(
            "beta/admin",
            { action: "configure", settings },
            {
              cookie: `ng_account_session=${admin.session.sessionToken}`,
              "x-netgrid-csrf": admin.session.csrfToken,
            },
          )
        ).status,
      ).toBe(200);
    const request = async (email: string) =>
      (await post("email/verify", { email })).status;
    const user = (name: string) => ({
      loginName: name,
      displayName: name,
      password: "Eine ausreichend lange Passphrase",
    });
    try {
      expect(await request("nova@example.org")).toBe(409);
      await configure({
        selfRegistrationOpen: true,
        registrationWithoutEmailOpen: false,
      });
      expect((await post("register", user("Nova"))).status).toBe(409);
      expect(await request("not-an-address")).toBe(400);
      expect(
        (
          await post(
            "email/verify",
            { email: "nova@example.org" },
            { origin: "https://other.example" },
          )
        ).status,
      ).toBe(403);
      expect(await request("Nova@example.org")).toBe(202);
      await vi.waitFor(() => expect(messages).toHaveLength(1));
      const proof = messages[0]!;
      if (proof.kind !== "verify") throw Error("missing proof");
      expect(proof.email).toBe("nova@example.org");
      const activate = (name: string) =>
        post("email/activate", { token: proof.token, ...user(name) });

      await configure({ selfRegistrationOpen: false });
      expect((await activate("Nova")).status).toBe(409);
      await configure({ selfRegistrationOpen: true });
      const taken = await activate("Admin");
      expect(taken.status).toBe(400);
      expect((await taken.json()).error.code).toBe("login_name_unavailable");
      const accepted = await activate("Nova");
      expect(accepted.status).toBe(200);
      const { account } = await accepted.json();
      expect(account).toMatchObject({ loginName: "Nova", role: "user" });
      expect(await accountAuth.verifiedEmail(account.accountId)).toBe(
        "nova@example.org",
      );
      expect((await activate("Nova2")).status).toBe(404);

      // A known address gets the same answer but neither mail nor account.
      client = 2;
      expect(await request("nova@example.org")).toBe(202);
      expect(await request("rin@example.org")).toBe(202);
      await vi.waitFor(() => expect(messages).toHaveLength(2));
      expect(messages[1]).toMatchObject({ email: "rin@example.org" });

      const answers = [];
      for (let i = 0; i < 4; i += 1)
        answers.push(await request(`flood-${i}@example.org`));
      expect(answers).toEqual([202, 202, 202, 429]);

      // Many clients together cannot exceed the cap for the whole server.
      for (let i = 0; i < 80; i += 1) {
        client = 10 + i;
        await request(`list-${i}@example.org`);
      }
      client = 200;
      expect(await request("late@example.org")).toBe(429);
      expect(messages).toHaveLength(SELF_REGISTRATION_MAILS_PER_HOUR);
    } finally {
      await handle.close();
    }
  });

  it("requires session, CSRF, password and mailbox for an existing account", async () => {
    const origin = "https://play.netgrid.example";
    const deploymentConfig = loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_internet",
      NETGRID_WEB_BASE_URL: origin,
      NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
      NETGRID_ALLOWED_ORIGINS: origin,
      NETGRID_TOKEN_SALT: "binding-mail-test-salt",
    } as NodeJS.ProcessEnv);
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      tokenSalt: "binding-mail-test-salt",
    });
    const created = await accountAuth.createAccountWithPassword({
      loginName: "Emma",
      displayName: "Emma",
      password: ADMIN_PASSWORD,
    });
    let token = "";
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage()),
      {
        accountAuth,
        deploymentConfig,
        accountMailer: {
          mode: "optional",
          send: async (m) => {
            if (m.kind === "bind") token = m.token;
          },
        },
      },
    );
    const base = await listen(handle);
    try {
      const response = await login(base, "Emma", ADMIN_PASSWORD, origin);
      const headers = authHeaders(
        response.headers.get("set-cookie")!.split(";")[0]!,
        (await response.json()).csrfToken,
        origin,
      );
      const post = (
        route: string,
        data: unknown,
        extra: Record<string, string> = {},
      ) =>
        fetch(base + "/api/account/email/" + route, {
          method: "POST",
          body: JSON.stringify(data),
          headers: { ...headers, ...extra },
        });
      const email = "emma@example.org";
      const input = { email, password: ADMIN_PASSWORD };
      expect((await post("bind", input, { cookie: "" })).status).toBe(401);
      expect((await post("bind", input, { "x-netgrid-csrf": "" })).status).toBe(
        403,
      );
      expect(
        (await post("bind", { email, password: "incorrect" })).status,
      ).toBe(401);
      expect(token).toBe("");
      expect((await post("bind", input)).status).toBe(202);
      await vi.waitFor(() => expect(token).toMatch(/^\d{8}$/));
      expect(
        await accountAuth.verifiedEmail(created.account.accountId),
      ).toBeUndefined();
      expect((await post("confirm", { token })).status).toBe(200);
      expect((await post("confirm", { token })).status).toBe(400);
      expect(
        await (
          await fetch(base + "/api/account/email/status", { headers })
        ).json(),
      ).toEqual({ verified: true });
      expect(await accountAuth.verifiedEmail(created.account.accountId)).toBe(
        email,
      );
    } finally {
      await handle.close();
    }
  });

  it("only publishes confirmed issue text from an authenticated same-origin player with CSRF", async () => {
    const origin = "https://play.netgrid.example";
    const deploymentConfig = loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_internet",
      NETGRID_WEB_BASE_URL: origin,
      NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
      NETGRID_ALLOWED_ORIGINS: origin,
      NETGRID_TOKEN_SALT: "issue-http-test-salt",
    } as NodeJS.ProcessEnv);
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "issue-http-test-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const admin = await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: ADMIN_PASSWORD,
    });
    const accountStatistics = new AccountMatchStatisticsService();
    const matchId = "match_0123456789abcdef";
    const foreignId = "match_abcdef0123456789";
    for (const id of [matchId, foreignId]) {
      await accountStatistics.bindAuthenticatedParticipant({
        accountId: id === matchId ? admin.account.accountId : "other-account",
        matchId: id,
        participantSlot: "player_a",
        bindingSource: "authenticated_create",
      });
    }
    const posted: { title: string; body: string }[] = [];
    let now = Date.parse("2026-12-21T12:00:00.000Z");
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage()),
      {
        deploymentConfig,
        accountAuth,
        accountStatistics,
        issueReporter: new IssueReporter(
          ":memory:",
          "123",
          async (draft) => {
            posted.push(draft);
            return 20;
          },
          () => now,
        ),
      },
    );
    const base = await listen(handle);
    try {
      const policy = await (
        await fetch(base + "/api/account/access-policy")
      ).json();
      expect(policy).toMatchObject({ issueReportingEnabled: true });
      expect(policy.privateDiagnosticReportingEnabled).toBeUndefined();
      const signed = await login(base, "admin", ADMIN_PASSWORD, origin);
      const headers = authHeaders(
        signed.headers.get("set-cookie")!.split(";")[0]!,
        (await signed.json()).csrfToken,
        origin,
      );
      const match = {
        area: "game",
        matchId,
        webBuild: "12469",
        matchVersion: 327,
        stateVersion: 298,
      };
      const publicInput = { ...match, text: "Die Anzeige friert ein." };
      const request = (path: string, input: object, overrides = {}) =>
        fetch(base + "/api/account/issues" + path, {
          method: "POST",
          headers: { ...headers, ...overrides },
          body: JSON.stringify(input),
        });
      const post = (overrides: Record<string, string>, confirmed = true) =>
        request("", { ...publicInput, confirmed }, overrides);
      expect(
        (await request("/preview", match, { "x-netgrid-csrf": "wrong" }))
          .status,
      ).toBe(403);
      const preview = await request("/preview", {
        ...match,
        diagnosticReference: "FORGED",
        catalogBuild: "MARKER",
        seatToken: "MARKER",
      });
      expect(preview.status).toBe(200);
      const { lines } = (await preview.json()) as { lines: string[] };
      expect(lines).toContain("Bereich · Aktives Spiel");
      expect(lines).toContain("Partie: " + matchId);
      const foreign = { ...match, matchId: foreignId };
      const foreignPreview = await request("/preview", foreign);
      expect(await foreignPreview.json()).toEqual({
        lines: lines.filter((line) => !line.startsWith("Partie: ")),
      });
      expect(lines).toContain("Web build 12469 (vom Client gemeldet)");
      expect(lines.join("\n")).toMatch(
        /match version 327 · state version 298 \(vom Client gemeldet/,
      );
      expect(lines.join("\n")).toMatch(
        /Katalogstand \(Server\): fnv1a:[a-f0-9]{8}/,
      );
      expect(lines).toContain("Engine build 123");
      expect(lines).toContain("Server build 123");
      expect(JSON.stringify(lines)).not.toMatch(
        /FORGED|MARKER|Privater Diagnosebericht/,
      );
      expect(posted).toHaveLength(0);
      expect(
        (await request("/preview", { ...match, stateVersion: "298" })).status,
      ).toBe(400);
      expect(
        (
          await request("", {
            ...publicInput,
            confirmed: true,
            webBuild: "FORGED",
          })
        ).status,
      ).toBe(400);
      expect((await post({ cookie: "" })).status).toBe(401);
      expect((await post({ origin: "https://other.example" })).status).toBe(
        403,
      );
      expect((await post({ "x-netgrid-csrf": "wrong" })).status).toBe(403);
      expect((await post({}, false)).status).toBe(400);
      expect(posted).toHaveLength(0);
      expect(await (await post({})).json()).toEqual({
        status: "published",
        number: 20,
      });
      expect(await (await post({})).json()).toEqual({
        status: "duplicate",
        number: 20,
      });
      expect(posted).toHaveLength(1);
      for (const line of lines) expect(posted[0]!.body).toContain(line);
      expect(posted[0]!.body).toContain("Die Anzeige friert ein.");
      expect(posted[0]!.body).not.toContain("Privater Diagnosebericht");
      const missing = { area: "options" };
      const missingPreview = await request("/preview", missing);
      expect(missingPreview.status).toBe(200);
      const { lines: missingLines } = (await missingPreview.json()) as {
        lines: string[];
      };
      expect(missingLines.join("\n")).not.toMatch(
        /Partie:|Web build|match version|state version/,
      );
      now += 11 * 60 * 1000;
      expect(
        (
          await request("", {
            ...missing,
            confirmed: true,
            text: "Eine andere Meldung ohne Spielstand.",
          })
        ).status,
      ).toBe(200);
      expect(posted[1]!.body).not.toMatch(
        /Partie:|Web build|match version|state version/,
      );
      for (const line of missingLines) expect(posted[1]!.body).toContain(line);
      now += 11 * 60 * 1000;
      const response = await request("", {
        ...foreign,
        text: "Meldung mit fremder Partie.",
        confirmed: true,
      });
      expect(response.status).toBe(200);
      expect(posted[2]!.body).not.toContain("Partie:");
      expect(posted[2]!.body).not.toContain(foreignId);
    } finally {
      await handle.close();
    }
  });

  it("keeps login neutral and enforces HttpOnly cookie, origin, CSRF, admin invite and one-time acceptance", async () => {
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "account-http-test-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const fixtureAdmin = await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: ADMIN_PASSWORD,
    });
    const matchStorage = new InMemoryMatchStorage();
    const accountStatistics = new AccountMatchStatisticsService(
      new InMemoryAccountStatisticsStorage(),
      { now: () => "2026-07-19T00:00:00.000Z" },
    );
    const handle = createNetgridHttpServer(
      new MultiplayerService(matchStorage, {
        tokenSalt: "account-http-match-salt",
      }),
      {
        deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
        accountAuth,
        invitationMailer: async () => {
          throw Error("LAN must not send email");
        },
        accountStatistics,
      },
    );
    const baseUrl = await listen(handle);
    try {
      const policy = await (
        await fetch(baseUrl + "/api/account/access-policy")
      ).json();
      expect(policy).not.toHaveProperty("invitationMailEnabled");
      expect(policy).not.toHaveProperty("accountEmailMode");
      const unknown = await login(
        baseUrl,
        "unbekannt",
        "Falsche geheime Passphrase 2026",
      );
      const wrong = await login(
        baseUrl,
        "admin",
        "Falsche geheime Passphrase 2026",
      );
      expect(unknown.status).toBe(401);
      expect(wrong.status).toBe(401);
      expect(await unknown.json()).toEqual(await wrong.json());

      const signedIn = await login(baseUrl, "admin", ADMIN_PASSWORD);
      const signedInText = await signedIn.text();
      const expectedAdmin = {
        accountId: fixtureAdmin.account.accountId,
        loginName: "admin",
        displayName: "Admin",
        role: "admin",
      };
      type LoginResponse = { csrfToken: string; account: typeof expectedAdmin };
      const signedInPayload = JSON.parse(signedInText) as LoginResponse;
      const setCookie = signedIn.headers.get("set-cookie") ?? "";
      const cookie = setCookie.split(";", 1)[0] ?? "";
      expect(signedIn.status).toBe(200);
      expect(
        /^ng_account_session=[^;]+; HttpOnly; SameSite=Lax; Path=\/; Max-Age=1209600$/.test(
          setCookie,
        ),
      ).toBe(true);
      expect(signedInPayload.account).toMatchObject(expectedAdmin);
      expect(
        typeof signedInPayload.csrfToken === "string" &&
          signedInPayload.csrfToken.length > 0,
      ).toBe(true);
      // Do not dump a cookie or credential in a failing test's output.
      for (const secret of [ADMIN_PASSWORD, "sessionToken", "TokenHash"]) {
        expect(signedInText.includes(secret)).toBe(false);
      }

      const firstRestoredSession = await fetch(
        `${baseUrl}/api/account/session`,
        { headers: { cookie } },
      );
      const secondRestoredSession = await fetch(
        `${baseUrl}/api/account/session`,
        { headers: { cookie } },
      );
      const restoredAccount = async (restored: Response) => {
        expect(restored.status).toBe(200);
        const payload = (await restored.json()) as LoginResponse;
        expect(payload.account).toMatchObject(expectedAdmin);
        expect(payload.csrfToken === signedInPayload.csrfToken).toBe(true);
        return payload;
      };
      const firstRestoredPayload = await restoredAccount(firstRestoredSession);
      await restoredAccount(secondRestoredSession);

      const noCsrf = await fetch(`${baseUrl}/api/account/admin/invites`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN, cookie },
        body: JSON.stringify({
          loginName: "runner-one",
          displayName: "RunnerEins",
        }),
      });
      expect(noCsrf.status).toBe(403);

      const foreignOrigin = await fetch(`${baseUrl}/api/account/logout`, {
        method: "POST",
        headers: {
          origin: "https://attacker.example",
          cookie,
          "x-netgrid-csrf": signedInPayload.csrfToken,
        },
      });
      expect(foreignOrigin.status).toBe(403);

      const invited = await fetch(`${baseUrl}/api/account/admin/invites`, {
        method: "POST",
        headers: authHeaders(cookie, signedInPayload.csrfToken),
        body: JSON.stringify({ note: "LAN-Notiz" }),
      });
      expect(invited.status).toBe(201);
      const invitePayload = await invited.json();
      expect(invitePayload.invite).toEqual({ expiresAt: null });
      const inviteUrl = baseUrl + "/api/account/admin/invites";
      const adminHeaders = authHeaders(cookie, signedInPayload.csrfToken);
      const history = async () =>
        (await (await fetch(inviteUrl, { headers: adminHeaders })).json())
          .invitations;
      expect(await history()).toMatchObject([
        { note: "LAN-Notiz", status: "open" },
      ]);
      expect(JSON.stringify(await history())).not.toContain(
        invitePayload.inviteToken,
      );
      const change = (action: string, expectedStatus: string) =>
        fetch(inviteUrl + "/" + invitePayload.inviteId + "/" + action, {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({ expectedStatus }),
        });
      const accept = (loginName: string, displayName: string) =>
        fetch(
          baseUrl +
            "/api/account/invites/" +
            invitePayload.inviteToken +
            "/accept",
          {
            method: "POST",
            headers: { "content-type": "application/json", origin: ORIGIN },
            body: JSON.stringify({
              loginName,
              displayName,
              password: "Sehr sichere Runner Passphrase 2026",
            }),
          },
        );
      expect((await change("block", "open")).status).toBe(200);
      expect((await accept("runner-one", "RunnerEins")).status).toBe(404);
      expect((await change("unblock", "blocked")).status).toBe(200);
      const taken = await accept("ADMIN", "Anderer");
      expect(taken.status).toBe(400);
      expect((await taken.json()).error.code).toBe("login_name_unavailable");
      expect((await accept("runner-one", "   ")).status).toBe(400);
      expect(
        (
          await fetch(baseUrl + "/api/account/admin/invites/email", {
            method: "POST",
            headers: authHeaders(cookie, signedInPayload.csrfToken),
            body: JSON.stringify({
              ...invitePayload,
              email: "demo@example.org",
              locale: "de",
            }),
          })
        ).status,
      ).toBe(404);

      const accepted = await accept("runner-one", "RunnerEins");
      expect(accepted.status).toBe(200);
      const acceptedText = await accepted.text();
      expect(acceptedText).not.toContain(invitePayload.inviteToken);
      expect(acceptedText).not.toContain("LAN-Notiz");
      expect(JSON.parse(acceptedText).account).toMatchObject({
        loginName: "runner-one",
        displayName: "RunnerEins",
      });
      expect(await history()).toMatchObject([
        { note: "LAN-Notiz", status: "registered", loginName: "runner-one" },
      ]);
      expect((await accept("somebody", "AnderePerson")).status).toBe(404);
      expect(
        (
          await fetch(
            `${baseUrl}/api/account/invites/${invitePayload.inviteToken}`,
          )
        ).status,
      ).toBe(404);

      const userCookie = accepted.headers.get("set-cookie")!.split(";")[0]!;
      const userCsrf = JSON.parse(acceptedText).csrfToken;
      for (const [headers, status] of [
        [authHeaders("", ""), 401],
        [authHeaders(userCookie, userCsrf), 403],
        [authHeaders(cookie, ""), 403],
      ] as const) {
        const denied = await fetch(`${baseUrl}/api/matches`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            playMode: "human_vs_ai",
            aiTraceMode: "summary",
            role: "admin",
          }),
        });
        expect(denied.status).toBe(status);
      }
      expect(await matchStorage.list()).toHaveLength(0);
      const createdMatch = await fetch(`${baseUrl}/api/matches`, {
        method: "POST",
        headers: authHeaders(cookie, signedInPayload.csrfToken),
        body: JSON.stringify({
          hostSide: "runner",
          playMode: "human_vs_ai",
          humanSide: "runner",
          displayName: "Manipulierter Gastname",
          aiTraceMode: "detailed",
          seed: "account-name-is-authoritative",
        }),
      });
      expect(createdMatch.status).toBe(201);
      const storedMatch = (await matchStorage.list()).find(
        (record) => record.match.seed === "account-name-is-authoritative",
      );
      expect(storedMatch?.match.aiTraceMode).toBe("detailed");
      expect(storedMatch?.sessions[0]?.displayName).toBe("Admin");
      expect(storedMatch?.match.participantIdentities).toEqual({
        player_a: "account",
      });
      expect(
        await accountStatistics.bindingsForMatch(
          storedMatch?.match.matchId ?? "",
        ),
      ).toEqual([
        expect.objectContaining({
          participantSlot: "player_a",
          accountId: signedInPayload.account.accountId,
          bindingSource: "authenticated_create",
        }),
      ]);
      expect(JSON.stringify(storedMatch)).not.toContain(
        signedInPayload.account.accountId,
      );

      // Free the account’s active seat before joining the other host.
      const created = (await createdMatch.json()) as CreateMatchResult;
      const aborted = await fetch(
        `${baseUrl}/api/matches/${encodeURIComponent(created.matchId)}/abort`,
        {
          method: "POST",
          headers: authHeaders(cookie, signedInPayload.csrfToken),
          body: JSON.stringify({
            side: created.hostSide,
            sessionToken: created.hostSessionToken,
            knownMatchVersion: created.matchVersion,
          }),
        },
      );
      expect(aborted.status).toBe(200);

      const guestLobby = await fetch(`${baseUrl}/api/matches`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({
          hostSide: "runner",
          mode: "human_vs_human",
          displayName: "Gastgeber",
        }),
      });
      expect(guestLobby.status).toBe(201);
      const guestLobbyPayload = (await guestLobby.json()) as {
        joinUrl: string;
      };
      const guestLobbyUrl = new URL(guestLobbyPayload.joinUrl);
      const joined = await fetch(
        `${baseUrl}/api/matches/${encodeURIComponent(guestLobbyUrl.searchParams.get("matchId") ?? "")}/join`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: ORIGIN,
            cookie,
          },
          body: JSON.stringify({
            token: guestLobbyUrl.searchParams.get("joinToken"),
            displayName: "Manipulierter Beitrittsname",
          }),
        },
      );
      expect(joined.status).toBe(200);
      const joinedMatch = (await matchStorage.list()).find(
        (record) =>
          record.match.matchId === guestLobbyUrl.searchParams.get("matchId"),
      );
      expect(joinedMatch?.sessions[1]?.displayName).toBe("Admin");
      expect(joinedMatch?.match.participantIdentities).toEqual({
        player_a: "guest",
        player_b: "account",
      });
      expect(
        await accountStatistics.bindingsForMatch(
          joinedMatch?.match.matchId ?? "",
        ),
      ).toEqual([
        expect.objectContaining({
          participantSlot: "player_b",
          accountId: signedInPayload.account.accountId,
          bindingSource: "authenticated_join",
        }),
      ]);

      const loggedOut = await fetch(`${baseUrl}/api/account/logout`, {
        method: "POST",
        headers: authHeaders(cookie, firstRestoredPayload.csrfToken),
      });
      expect(loggedOut.status).toBe(200);
      expect(
        (await fetch(`${baseUrl}/api/account/session`, { headers: { cookie } }))
          .status,
      ).toBe(401);
    } finally {
      await handle.close();
    }
  });

  it("only sends the issuing admin's active link, including on SMTP retry", async () => {
    const origin = "https://play.netgrid.example";
    const deploymentConfig = loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_internet",
      NETGRID_WEB_BASE_URL: origin,
      NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
      NETGRID_ALLOWED_ORIGINS: origin,
      NETGRID_TOKEN_SALT: "invitation-mail-test-salt",
    } as NodeJS.ProcessEnv);
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "invitation-mail-test-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const admin = await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: ADMIN_PASSWORD,
    });
    const messages: unknown[] = [];
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage()),
      {
        accountAuth,
        deploymentConfig,
        invitationMailer: async (message) => {
          messages.push(message);
          if (messages.length === 1)
            throw Error(
              "SMTP refused " + message.email + " " + message.inviteToken,
            );
        },
      },
    );
    const base = await listen(handle);
    try {
      expect(
        await (await fetch(base + "/api/account/access-policy")).json(),
      ).toMatchObject({ invitationMailEnabled: true, accountEmailMode: "off" });
      const logged = await login(base, "admin", ADMIN_PASSWORD, origin);
      const adminHeaders = authHeaders(
        logged.headers.get("set-cookie")!.split(";")[0]!,
        (await logged.json()).csrfToken,
        origin,
      );
      const url = base + "/api/account/admin/invites";
      const post = (path: string, data: unknown, headers = adminHeaders) =>
        fetch(url + path, {
          method: "POST",
          headers,
          body: JSON.stringify(data),
        });
      const created = await post("", { note: "PRIVATE-NOTE" });
      expect(created.status).toBe(201);
      const { inviteId, inviteToken } = await created.json();
      const request = {
        inviteToken,
        email: "player@example.org",
        locale: "fr",
      };
      const send = () => post("/email", request);
      expect(
        (
          await post("/email", request, {
            ...adminHeaders,
            "x-netgrid-csrf": "",
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await post("/email", request, {
            ...adminHeaders,
            origin: "https://other.example",
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await post("/email", {
            ...request,
            email: "a@example.org,b@example.org",
          })
        ).status,
      ).toBe(400);
      expect((await post("/email", { ...request, locale: "xx" })).status).toBe(
        400,
      );
      const other = await accountAuth.createInvite({
        createdByAccountId: "other",
      });
      expect(
        (await post("/email", { ...request, inviteToken: other.inviteToken }))
          .status,
      ).toBe(409);
      const change = (action: string, expectedStatus: string) =>
        post("/" + inviteId + "/" + action, { expectedStatus });
      expect((await change("block", "open")).status).toBe(200);
      expect((await send()).status).toBe(409);
      expect((await change("unblock", "blocked")).status).toBe(200);
      expect(messages).toHaveLength(0);
      const failure = await send();
      expect(failure.status).toBe(502);
      const details = await failure.text();
      expect(details).not.toContain(request.email);
      expect(details).not.toContain(inviteToken);
      expect(await (await send()).json()).toEqual({ accepted: true });
      const sent = { ...request, expiresAt: null };
      expect(messages).toEqual([sent, sent]);
      const rows = await accountAuth.listRegistrationInvites(
        admin.account.accountId,
      );
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(request.email);
      const accept = () =>
        fetch(base + "/api/account/invites/" + inviteToken + "/accept", {
          method: "POST",
          headers: { origin, "content-type": "application/json" },
          body: JSON.stringify({
            loginName: "Sam",
            password: "Eine sichere neue Passphrase 2026",
          }),
        });
      const accepted = await accept();
      expect(accepted.status).toBe(200);
      const playerHeaders = authHeaders(
        accepted.headers.get("set-cookie")!.split(";")[0]!,
        (await accepted.json()).csrfToken,
        origin,
      );
      expect((await post("/email", request, playerHeaders)).status).toBe(403);
      expect((await accept()).status).toBe(404);
      expect((await send()).status).toBe(409);
      expect(messages).toHaveLength(2);
    } finally {
      await handle.close();
    }
  });

  it("creates one-time admin resets, revokes existing sessions and uses Secure cookies in private internet", async () => {
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "account-http-private-salt",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: ADMIN_PASSWORD,
    });
    const deploymentConfig = loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_internet",
      NETGRID_WEB_BASE_URL: "https://play.netgrid.example",
      NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
      NETGRID_ALLOWED_ORIGINS: "https://play.netgrid.example",
      NETGRID_TOKEN_SALT: "private-account-http-salt",
    } as NodeJS.ProcessEnv);
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage()),
      { deploymentConfig, accountAuth },
    );
    const baseUrl = await listen(handle);
    try {
      const signedIn = await login(
        baseUrl,
        "admin",
        ADMIN_PASSWORD,
        "https://play.netgrid.example",
      );
      const payload = (await signedIn.json()) as { csrfToken: string };
      const setCookie = signedIn.headers.get("set-cookie") ?? "";
      const cookie = setCookie.split(";", 1)[0] ?? "";
      expect(setCookie).toContain("; Secure");

      const reset = await fetch(`${baseUrl}/api/account/admin/resets`, {
        method: "POST",
        headers: authHeaders(
          cookie,
          payload.csrfToken,
          "https://play.netgrid.example",
        ),
        body: JSON.stringify({ loginName: "admin" }),
      });
      expect(reset.status).toBe(201);
      const resetPayload = (await reset.json()) as { resetToken: string };
      const accepted = await fetch(
        `${baseUrl}/api/account/resets/${resetPayload.resetToken}/accept`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://play.netgrid.example",
          },
          body: JSON.stringify({
            newPassword: "Noch sicherere Admin Passphrase 2026",
          }),
        },
      );
      expect(accepted.status).toBe(200);
      expect(
        (await fetch(`${baseUrl}/api/account/session`, { headers: { cookie } }))
          .status,
      ).toBe(401);
      expect(
        (
          await login(
            baseUrl,
            "admin",
            ADMIN_PASSWORD,
            "https://play.netgrid.example",
          )
        ).status,
      ).toBe(401);
      expect(
        (
          await login(
            baseUrl,
            "admin",
            "Noch sicherere Admin Passphrase 2026",
            "https://play.netgrid.example",
          )
        ).status,
      ).toBe(200);
      expect(
        (
          await fetch(
            `${baseUrl}/api/account/resets/${resetPayload.resetToken}/accept`,
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                origin: "https://play.netgrid.example",
              },
              body: JSON.stringify({
                newPassword: "Dritte sichere Admin Passphrase 2026",
              }),
            },
          )
        ).status,
      ).toBe(404);
    } finally {
      await handle.close();
    }
  });
});

function login(
  baseUrl: string,
  loginName: string,
  password: string,
  origin = ORIGIN,
): Promise<Response> {
  return fetch(`${baseUrl}/api/account/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ loginName, password }),
  });
}

function authHeaders(
  cookie: string,
  csrfToken: string,
  origin = ORIGIN,
): Record<string, string> {
  return {
    "content-type": "application/json",
    origin,
    cookie,
    "x-netgrid-csrf": csrfToken,
  };
}

async function listen(
  handle: ReturnType<typeof createNetgridHttpServer>,
): Promise<string> {
  await new Promise<void>((resolve) =>
    handle.server.listen(0, "127.0.0.1", resolve),
  );
  const address = handle.server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing server address");
  return `http://127.0.0.1:${address.port}`;
}
