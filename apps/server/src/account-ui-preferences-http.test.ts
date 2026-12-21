import { describe, expect, it } from "vitest";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import {
  AccountUiPreferenceService,
  InMemoryAccountUiPreferenceStorage,
} from "./account-ui-preferences";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

const ORIGIN = "http://127.0.0.1:3100";
const PASSWORD = "Sichere Profil Passphrase 2026";

describe("account UI preferences HTTP API", () => {
  it("restores the same profile in another session and keeps profile changes, export and deletion isolated", async () => {
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "ui-preferences-http",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    await accountAuth.bootstrapAdmin({
      loginName: "alpha",
      displayName: "Alpha",
      password: PASSWORD,
    });
    await accountAuth.createAccountWithPassword({
      loginName: "beta",
      displayName: "Beta",
      password: PASSWORD,
    });
    const preferences = new AccountUiPreferenceService(
      new InMemoryAccountUiPreferenceStorage(),
    );
    const matches = new MultiplayerService(new InMemoryMatchStorage());
    const handle = createNetgridHttpServer(matches, {
      deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
      accountAuth,
      accountDecks: new AccountDeckService(new InMemoryAccountDeckStorage()),
      accountUiPreferences: preferences,
    });
    await new Promise<void>((resolve) =>
      handle.server.listen(0, "127.0.0.1", resolve),
    );
    const address = handle.server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing server address");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const url = `${baseUrl}/api/account/ui-preferences`;
    try {
      expect((await fetch(url)).status).toBe(401);
      const alpha = await login(baseUrl, "alpha");
      const beta = await login(baseUrl, "beta");
      expect(
        (
          await fetch(url, {
            method: "PUT",
            headers: {
              cookie: alpha.cookie,
              origin: ORIGIN,
              "content-type": "application/json",
            },
            body: '{"chronicleWidth":"off"}',
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(url, {
            method: "PUT",
            headers: authHeaders(alpha),
            body: '{"chronicleWidth":"invalid"}',
          })
        ).status,
      ).toBe(400);
      for (const width of ["wide", "medium", "narrow", "off"]) {
        const saved = await fetch(url, {
          method: "PUT",
          headers: authHeaders(alpha),
          body: JSON.stringify({
            chronicleWidth: width,
            accountId: beta.accountId,
          }),
        });
        expect(saved.status).toBe(200);
        expect(saved.headers.get("cache-control")).toBe("no-store");
        expect(await saved.json()).toEqual({
          chronicleWidth: width,
          options: { portrait: "netgrid" },
        });
      }
      const put = (body: unknown) =>
        fetch(url, {
          method: "PUT",
          headers: authHeaders(alpha),
          body: JSON.stringify(body),
        });
      const options = {
        portrait: "corp-24",
        theme: "white",
        pacing: "manual",
        sizes: JSON.stringify({
          minimums: { boardPercent: 80, rigPercent: 80 },
          tooltipPercent: 135,
          boardPercent: 115,
          rigPercent: 115,
          handPercent: 100,
          archivePercent: 100,
          zonePercent: 100,
          specialZonePercent: 100,
        }),
      };
      for (const response of await Promise.all([
        put({ options: { portrait: options.portrait } }),
        put({ options: { theme: options.theme } }),
        put({ options: { pacing: options.pacing, sizes: options.sizes } }),
      ]))
        expect(response.status).toBe(200);
      expect((await put({ chronicleWidth: "narrow" })).status).toBe(200);
      for (const invalid of [
        { portrait: "runner-0" },
        { portrait: "neutral-25" },
        { portrait: "https://example.com/image" },
        { portrait: { runner: "runner-2", corp: "corp-2" } },
        { theme: "red" },
        { debug: "true" },
        { gameplay: '{"aiDecisionDebugOverlayEnabled":true}' },
        { sizes: options.sizes.replace("80", "150") },
      ])
        expect((await put({ options: invalid })).status).toBe(400);
      const otherDevice = await login(baseUrl, "alpha");
      const restored = await fetch(url, {
        headers: { cookie: otherDevice.cookie },
      });
      expect(await restored.json()).toEqual({
        chronicleWidth: "narrow",
        options,
      });
      expect(
        await (await fetch(url, { headers: { cookie: beta.cookie } })).json(),
      ).toEqual({ chronicleWidth: "wide", options: { portrait: "netgrid" } });
      const firstMatch = await fetch(`${baseUrl}/api/matches`, {
        method: "POST",
        headers: authHeaders(beta),
        body: JSON.stringify({
          hostSide: "corp",
          playMode: "human_vs_ai",
          humanSide: "corp",
        }),
      });
      expect(firstMatch.status).toBe(201);
      expect((await firstMatch.json()).ownPortrait).toMatchObject({
        portraitId: "netgrid",
      });
      const second = await fetch(url, {
        method: "PUT",
        headers: authHeaders(beta),
        body: JSON.stringify({ options: { portrait: "neutral-12" } }),
      });
      expect(second.status).toBe(200);
      const created = await fetch(`${baseUrl}/api/matches`, {
        method: "POST",
        headers: authHeaders(alpha),
        body: JSON.stringify({
          hostSide: "runner",
          mode: "human_vs_human",
          portraitId: "runner-2",
        }),
      });
      expect(created.status).toBe(201);
      const host = await created.json();
      const joined = await fetch(
        `${baseUrl}/api/matches/${host.matchId}/join`,
        {
          method: "POST",
          headers: authHeaders(beta),
          body: JSON.stringify({
            token: new URL(host.joinUrl).searchParams.get("joinToken"),
            portraitId: "corp-3",
          }),
        },
      );
      expect(joined.status).toBe(200);
      const peer = await joined.json();
      expect(peer.opponentStatus).toMatchObject({
        displayName: "Alpha",
        portraitId: "corp-24",
      });
      expect((await put({ options: { portrait: "runner-6" } })).status).toBe(
        200,
      );
      const next = await fetch(`${baseUrl}/api/matches`, {
        method: "POST",
        headers: authHeaders(alpha),
        body: JSON.stringify({
          hostSide: "corp",
          playMode: "human_vs_ai",
          humanSide: "corp",
        }),
      });
      expect(next.status).toBe(201);
      const nextMatch = await next.json();
      expect(nextMatch.ownPortrait).toEqual({
        portraitId: "runner-6",
        displayName: "Alpha",
      });
      expect(nextMatch.opponentStatus).not.toHaveProperty("portraitId");
      for (const [side, token, displayName, portraitId] of [
        ["runner", host.hostSessionToken, "Beta", "neutral-12"],
        ["corp", peer.sessionToken, "Alpha", "corp-24"],
      ] as const) {
        const state = await matches.bootstrap(host.matchId, side, token, {
          allowLobby: true,
        });
        expect(state).toMatchObject({
          opponentStatus: { displayName, portraitId },
        });
        if ("startLobby" in state && state.startLobby) {
          expect(state.startLobby.participants.player_a.portraitId).toBe(
            "corp-24",
          );
          expect(state.startLobby.participants.player_b.portraitId).toBe(
            "neutral-12",
          );
        }
        expect(JSON.stringify(state)).not.toContain(alpha.accountId);
        expect(JSON.stringify(state)).not.toContain(beta.accountId);
        expect(JSON.stringify(state)).not.toContain("tooltipPercent");
      }
      const exported = await fetch(`${baseUrl}/api/account/export`, {
        headers: { cookie: alpha.cookie },
      });
      expect(await exported.json()).toMatchObject({
        schemaVersion: "netgrid-account-export-v4",
        uiPreferences: {
          chronicleWidth: "narrow",
          options: { ...options, portrait: "runner-6" },
        },
      });
      const deleted = await fetch(`${baseUrl}/api/account`, {
        method: "DELETE",
        headers: authHeaders(alpha),
        body: JSON.stringify({ currentPassword: PASSWORD }),
      });
      expect(deleted.status).toBe(200);
      expect(await preferences.load(alpha.accountId)).toEqual({
        chronicleWidth: "wide",
        options: { portrait: "netgrid" },
      });
      expect(
        (await fetch(url, { headers: { cookie: otherDevice.cookie } })).status,
      ).toBe(401);
      expect(
        await (await fetch(url, { headers: { cookie: beta.cookie } })).json(),
      ).toEqual({
        chronicleWidth: "wide",
        options: { portrait: "neutral-12" },
      });
    } finally {
      await handle.close();
    }
  });
});

async function login(baseUrl: string, loginName: string) {
  const response = await fetch(`${baseUrl}/api/account/login`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ loginName, password: PASSWORD }),
  });
  expect(response.status).toBe(200);
  const payload = (await response.json()) as {
    csrfToken: string;
    account: { accountId: string };
  };
  const cookie = response.headers.get("set-cookie")?.split(";", 1)[0];
  if (!cookie) throw new Error("Missing test session cookie");
  return {
    cookie,
    csrfToken: payload.csrfToken,
    accountId: payload.account.accountId,
  };
}

function authHeaders(auth: { cookie: string; csrfToken: string }) {
  return {
    cookie: auth.cookie,
    origin: ORIGIN,
    "content-type": "application/json",
    "x-netgrid-csrf": auth.csrfToken,
  };
}
