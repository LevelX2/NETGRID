import { writeFileSync } from "node:fs";
import { once } from "node:events";
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "@netgrid/runtime-data/product-default-decks";
import { describe, expect, it } from "vitest";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import { AccountMatchStatisticsService } from "./account-statistics";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import {
  InMemoryMaintenanceCredentialStore,
  MaintenanceAuthService,
} from "./maintenance-auth";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import type { ServerOverviewSnapshot } from "./server-overview";

const origin = "http://127.0.0.1:3100";
const maintenancePassword = "Isoliertes Test-Wartungspasswort";
const testSalt = "isolated-overview-lan-test-salt";

async function setup() {
  const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
    tokenSalt: testSalt,
    passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    defaultAccessMode: "simple",
  });
  const maintenanceAuth = new MaintenanceAuthService(
    new InMemoryMaintenanceCredentialStore(),
    { passwordKdf: TEST_ACCOUNT_PASSWORD_KDF },
  );
  await maintenanceAuth.bootstrapPassword(maintenancePassword);
  let gameTime = Date.parse("2026-12-01T10:00:00Z");
  const service = new MultiplayerService(new InMemoryMatchStorage(), {
    tokenSalt: testSalt,
    now: () => new Date(gameTime).toISOString(),
  });
  const handle = createNetgridHttpServer(service, {
    accountAuth,
    accountStatistics: new AccountMatchStatisticsService(),
    maintenanceAuth,
    deploymentConfig: loadDeploymentConfig({
      NETGRID_DEPLOYMENT_PROFILE: "private_lan",
      NETGRID_WEB_BASE_URL: "http://192.168.99.10:3100",
      NETGRID_SERVER_BASE_URL: "http://192.168.99.10:8787",
      NETGRID_ALLOWED_ORIGINS: origin,
      NETGRID_TOKEN_SALT: testSalt,
    }),
  });
  handle.server.listen(0, "127.0.0.1");
  await once(handle.server, "listening");
  const address = handle.server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test listener");
  const base = `http://127.0.0.1:${address.port}`;
  function post(path: string, body: unknown, cookie?: string, csrf?: string) {
    return fetch(base + path, {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
        ...(csrf ? { "x-netgrid-csrf": csrf } : {}),
      },
      body: JSON.stringify(body),
    });
  }
  function heartbeat(connectionNumber: number, cookie?: string) {
    return post(
      "/api/server/overview",
      {
        connectionId: connectionNumber.toString(16).padStart(32, "0"),
      },
      cookie,
    );
  }
  const advanceGameTime = (elapsed: number) => {
    gameTime += elapsed;
  };
  return { handle, service, base, post, heartbeat, advanceGameTime };
}

function cookieOf(response: Response): string {
  const cookie = response.headers.get("set-cookie")?.split(";", 1)[0];
  if (!cookie)
    throw new Error(`Missing HTTP fixture cookie: ${response.status}`);
  return cookie;
}

async function ownOverview(
  response: Response,
): Promise<ServerOverviewSnapshot> {
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return (await response.json()) as ServerOverviewSnapshot;
}

describe("server overview through the isolated LAN HTTP surface", () => {
  it("measures 20 simultaneous client bodies, leaving unchanged sections out", async () => {
    const { handle, base, heartbeat, post } = await setup();
    try {
      const cookies = await Promise.all(
        Array.from({ length: 20 }, async (_, index) => {
          const response = await heartbeat(index + 1);
          await ownOverview(response.clone());
          return cookieOf(response);
        }),
      );
      async function batch(path: string) {
        const replies = await Promise.all(
          cookies.map(async (cookie) => {
            const response = await fetch(base + path, { headers: { cookie } });
            expect(response.status).toBe(200);
            const raw = await response.text();
            return { bytes: Buffer.byteLength(raw), data: JSON.parse(raw) };
          }),
        );
        return {
          total: replies.reduce((sum, reply) => sum + reply.bytes, 0),
          replies,
        };
      }
      const baseline = await batch("/api/server/overview");
      const summary = await batch("/api/server/overview?view=summary");
      const initial = await batch("/api/server/overview?view=detail");
      const first = initial.replies[0]!.data;
      expect(first.players).toHaveLength(20);
      expect(first.history.events).toHaveLength(10);
      expect(new Set(initial.replies.map((r) => r.data.selfIndex)).size).toBe(
        20,
      );
      const query =
        "/api/server/overview?view=detail&epoch=" +
        first.versions.epoch +
        "&players=" +
        first.versions.players +
        "&history=" +
        first.versions.history +
        "&after=" +
        first.history.events[0].id;
      const unchanged = await batch(query);
      expect(
        unchanged.replies.every(({ data }) => !data.players && !data.history),
      ).toBe(true);
      const joined = await post("/api/server/overview?view=summary", {
        connectionId: "9".repeat(32),
      });
      expect(joined.status).toBe(200);
      await joined.text();
      const changed = await batch(query);
      expect(
        changed.replies.every(
          ({ data }) =>
            data.players.length === 21 &&
            data.history.mode === "append" &&
            data.history.events.length === 1,
        ),
      ).toBe(true);
      expect(summary.total).toBeLessThan(baseline.total / 4);
      expect(unchanged.total).toBeLessThan(baseline.total / 4);
      if (process.env.NETGRID_OVERVIEW_BENCH)
        writeFileSync(
          process.env.NETGRID_OVERVIEW_BENCH,
          JSON.stringify(
            {
              clients: 20,
              baseline: baseline.total,
              closed: summary.total,
              firstOpen: initial.total,
              unchanged: unchanged.total,
              afterJoin: changed.total,
            },
            null,
            2,
          ),
        );
    } finally {
      await handle.close();
    }
  });

  it("never signals a new private lobby to a different account or on the public list", async () => {
    const { handle, base, post } = await setup();
    try {
      const badName = await post("/api/account/profiles", {
        displayName: "Bad Name",
      });
      expect(badName.status).toBe(400);
      expect(await badName.json()).toMatchObject({
        error: { code: "display_name_invalid" },
      });
      const a = cookieOf(
        await post("/api/account/profiles", { displayName: "Alice" }),
      );
      const b = cookieOf(
        await post("/api/account/profiles", { displayName: "Béatrice" }),
      );
      expect(
        (await post("/api/account/profiles", { displayName: "BE\u0301ATRICE" }))
          .status,
      ).toBe(400);
      const publicPath = "/api/public/matches?view=versioned";
      const privatePath = "/api/account/active-matches?view=versioned";
      async function get(path: string, cookie: string, version?: string) {
        const response = await fetch(
          base + path + (version ? "&version=" + version : ""),
          { headers: { cookie } },
        );
        expect(response.status).toBe(200);
        return response.json();
      }
      const publicBefore = await get(publicPath, b);
      const ownBefore = await get(privatePath, a);
      const otherBefore = await get(privatePath, b);
      const created = await post(
        "/api/matches",
        {
          hostSide: "runner",
          mode: "human_vs_human",
          isPublic: false,
          displayName: "SpoofedName",
          lobbyOptions: { access: "private", tags: [] },
          participantADecks: {
            runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
            corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
          },
        },
        a,
      );
      expect(created.status).toBe(201);
      const { matchId } = await created.json();
      expect(await get(publicPath, b, publicBefore.version)).toEqual({
        version: publicBefore.version,
        unchanged: true,
      });
      expect(await get(privatePath, b, otherBefore.version)).toEqual({
        version: otherBefore.version,
        unchanged: true,
      });
      const own = await get(privatePath, a, ownBefore.version);
      expect(own.matches).toMatchObject([
        { matchId, isPublic: false, participantNames: { runner: "Alice" } },
      ]);
      expect(own.version).not.toBe(ownBefore.version);
    } finally {
      await handle.close();
    }
  });

  it("counts two independent guests and collapses tabs and local profile sessions", async () => {
    const { handle, base, post, heartbeat } = await setup();
    try {
      const firstGuest = await heartbeat(1);
      expect(firstGuest.headers.get("set-cookie")).toContain("HttpOnly");
      const firstCookie = cookieOf(firstGuest);
      expect((await ownOverview(firstGuest)).players).toHaveLength(1);
      expect(
        (await ownOverview(await heartbeat(2, firstCookie))).players,
      ).toHaveLength(1);
      const secondGuest = await heartbeat(3);
      const secondCookie = cookieOf(secondGuest);
      expect(secondCookie).not.toBe(firstCookie);
      const second = await ownOverview(secondGuest);
      expect(second.players).toHaveLength(2);
      expect(second.selfIndex).toBe(1);

      const registered = await post("/api/account/profiles", {
        displayName: "LokalProfil",
      });
      expect(registered.status).toBe(201);
      const profileCookie = cookieOf(registered);
      const { account } = (await registered.json()) as {
        account: { accountId: string };
      };
      const selected = await post("/api/account/profiles/select", {
        accountId: account.accountId,
      });
      expect(selected.status).toBe(200);
      const secondDevice = cookieOf(selected);
      expect(secondDevice).not.toBe(profileCookie);

      expect(
        (await ownOverview(await heartbeat(4, profileCookie))).players,
      ).toHaveLength(3);
      const snapshot = await ownOverview(await heartbeat(5, secondDevice));
      expect(snapshot.selfIndex).toBe(2);
      expect(snapshot.players.filter(({ guest }) => guest)).toHaveLength(2);
      expect(snapshot.players.filter(({ guest }) => !guest)).toEqual([
        { displayName: "LokalProfil", guest: false, status: "online" },
      ]);
      expect(
        snapshot.events.filter(({ kind }) => kind === "join"),
      ).toHaveLength(3);
      expect(JSON.stringify(snapshot)).not.toContain(account.accountId);
      expect(JSON.stringify(snapshot)).not.toContain(firstCookie);
      expect(JSON.stringify(snapshot)).not.toContain(secondCookie);
      expect(JSON.stringify(snapshot)).not.toContain(secondDevice);
      for (const player of snapshot.players)
        expect(Object.keys(player).sort()).toEqual([
          "displayName",
          "guest",
          "status",
        ]);

      expect((await fetch(base + "/api/account/beta")).status).toBe(404);
      expect(
        (await ownOverview(await fetch(base + "/api/server/overview"))).players,
      ).toHaveLength(3);
      const promoted = await ownOverview(
        await heartbeat(1, firstCookie + "; " + profileCookie),
      );
      expect(promoted.players).toHaveLength(2);
      expect(promoted.players[promoted.selfIndex!]?.displayName).toBe(
        "LokalProfil",
      );
      expect(
        (await ownOverview(await heartbeat(1, firstCookie))).players,
      ).toHaveLength(3);
    } finally {
      await handle.close();
    }
  });

  it("associates authorized HTTP participants with public player status without publishing a private guest name", async () => {
    const { handle, service, post, heartbeat, advanceGameTime } = await setup();
    const pair = {
      runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
      corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
    };
    try {
      const guestCookie = cookieOf(await heartbeat(31));
      const privateCookie = cookieOf(await heartbeat(32));
      const registered = await post("/api/account/profiles", {
        displayName: "ProfilZwei",
      });
      const profileCookie = cookieOf(registered);
      await ownOverview(await heartbeat(33, profileCookie));

      const create = (
        cookie: string,
        displayName: string,
        access: "public" | "private",
      ) =>
        post(
          "/api/matches",
          {
            hostSide: "runner",
            mode: "human_vs_human",
            displayName,
            lobbyOptions: { access, tags: [] },
            participantADecks: pair,
          },
          cookie,
        );
      expect(
        (await create(privateCookie, "Nur in der Privatpartie", "private"))
          .status,
      ).toBe(201);
      const response = await create(guestCookie, "Öffentlicher Gast", "public");
      expect(response.status).toBe(201);
      const created = (await response.json()) as {
        matchId: string;
        hostSessionToken: string;
        hostSide: "runner" | "corp";
      };
      const waiting = await ownOverview(await heartbeat(31, guestCookie));
      expect(waiting.players).toContainEqual({
        displayName: "Öffentlicher Gast",
        guest: true,
        status: "waiting",
      });
      expect(JSON.stringify(waiting)).not.toContain("Nur in der Privatpartie");

      const joined = await post(
        `/api/matches/${created.matchId}/join`,
        pair,
        profileCookie,
      );
      expect(joined.status).toBe(200);
      const unlisted = await ownOverview(await heartbeat(31, guestCookie));
      expect(unlisted.players).toContainEqual({
        displayName: "Öffentlicher Gast",
        guest: true,
        status: "online",
      });
      expect(
        unlisted.events.filter(({ kind }) => kind === "lobbyOpened"),
      ).toHaveLength(1);
      const peer = (await joined.json()) as {
        side: "runner" | "corp";
        sessionToken: string;
      };
      const sides = [
        {
          matchId: created.matchId,
          side: created.hostSide,
          sessionToken: created.hostSessionToken,
        },
        { matchId: created.matchId, ...peer },
      ];
      for (const { matchId, side, sessionToken } of sides)
        await service.setConnected(matchId, side, sessionToken, true);
      for (const { matchId, side, sessionToken } of sides)
        await service.setLobbyReady({
          matchId,
          side,
          sessionToken,
          ready: true,
        });
      advanceGameTime(60_000);
      expect((await service.activateLobbyCountdown(created.matchId)).ok).toBe(
        true,
      );
      const playing = await ownOverview(await heartbeat(33, profileCookie));
      expect(
        playing.players.filter(({ status }) => status === "playing"),
      ).toEqual([
        { displayName: "Öffentlicher Gast", guest: true, status: "playing" },
        { displayName: "ProfilZwei", guest: false, status: "playing" },
      ]);
      expect(
        playing.events.filter(({ kind }) => kind === "lobbyOpened"),
      ).toHaveLength(1);
      expect(
        playing.events.filter(({ kind }) => kind === "matchStarted"),
      ).toHaveLength(1);
    } finally {
      await handle.close();
    }
  });

  it("reports public and PIN match lifecycles without exposing the PIN or private matches", async () => {
    const { handle, base, service, advanceGameTime } = await setup();
    const pair = {
      runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
      corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
    };
    try {
      const read = async () =>
        ownOverview(await fetch(base + "/api/server/overview"));
      for (const access of ["public", "pin", "private"] as const) {
        const name = `Host ${access}`;
        const created = await service.createMatch({
          hostSide: "runner",
          participantADecks: pair,
          displayName: name,
          lobbyOptions: { access, tags: [] },
          ...(access === "pin" ? { lobbyPin: "5172" } : {}),
        });
        expect(
          (await read()).events.filter(({ kind }) => kind === "lobbyOpened"),
        ).toHaveLength(access === "public" ? 1 : 2);
        const token = created.joinUrl
          ? new URL(created.joinUrl).searchParams.get("joinToken")
          : null;
        const joined = await service.joinMatch(created.matchId, {
          ...pair,
          displayName: `Guest ${access}`,
          ...(token ? { token } : {}),
          ...(access === "pin" ? { lobbyPin: "5172" } : {}),
        });
        if ("error" in joined) throw new Error(joined.error.code);
        const host = {
          matchId: created.matchId,
          side: created.hostSide,
          sessionToken: created.hostSessionToken,
        };
        const peer = {
          matchId: created.matchId,
          side: joined.side,
          sessionToken: joined.sessionToken,
        };
        await service.setConnected(
          host.matchId,
          host.side,
          host.sessionToken,
          true,
        );
        await service.setConnected(
          peer.matchId,
          peer.side,
          peer.sessionToken,
          true,
        );
        await service.setLobbyReady({ ...host, ready: true });
        await service.setLobbyReady({ ...peer, ready: true });
        advanceGameTime(60_000);
        expect((await service.activateLobbyCountdown(host.matchId)).ok).toBe(
          true,
        );
        expect((await service.forfeitMatch(host)).ok).toBe(true);
        const snapshot = await read();
        expect(JSON.stringify(snapshot)).not.toContain(host.matchId);
        expect(JSON.stringify(snapshot)).not.toContain(host.sessionToken);
        expect(JSON.stringify(snapshot)).not.toContain('"5172"');
        expect(JSON.stringify(snapshot)).not.toContain("Host private");
        if (access !== "private") {
          expect(snapshot.events).toContainEqual(
            expect.objectContaining({
              kind: "matchStarted",
              displayNames: expect.arrayContaining([name, `Guest ${access}`]),
            }),
          );
          expect(snapshot.events).toContainEqual(
            expect.objectContaining({
              kind: "matchEnded",
              winner: `Guest ${access}`,
            }),
          );
        }
      }
      const { events } = await read();
      expect(events.filter(({ kind }) => kind === "matchStarted")).toHaveLength(
        2,
      );
      expect(events.filter(({ kind }) => kind === "matchEnded")).toHaveLength(
        2,
      );
    } finally {
      await handle.close();
    }
  });

  it("keeps a public LAN guest and exactly one start per game across a side swap", async () => {
    const { handle, heartbeat, post } = await setup();
    try {
      const guest = cookieOf(await heartbeat(50));
      const first = await post(
        "/api/matches",
        {
          mode: "human_corp_vs_runner_ai",
          hostSide: "corp",
          isPublic: true,
          displayName: "LAN Gast",
          aiPacingMode: "manual",
          settings: {
            matchFormat: "two_game_side_swap",
            seriesGamesPlanned: 2,
          },
          participantADecks: {
            runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
            corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
          },
        },
        guest,
      );
      expect(first.status).toBe(201);
      const game = await first.json();
      const access = {
        side: game.hostSide,
        sessionToken: game.hostSessionToken,
      };
      const path = "/api/matches/" + game.matchId;
      expect(
        (await post(path + "/forfeit", { ...access, scope: "game" }, guest)).ok,
      ).toBe(true);
      const next = await post(path + "/series-next", access, guest);
      expect(next.status).toBe(201);
      const snapshot = await ownOverview(await heartbeat(50, guest));
      expect(snapshot.players).toMatchObject([
        { guest: true, status: "playing" },
      ]);
      expect(
        snapshot.events.filter((e) => e.kind === "matchStarted"),
      ).toHaveLength(2);
      expect(
        snapshot.events.filter((e) => e.kind === "matchEnded"),
      ).toHaveLength(1);
    } finally {
      await handle.close();
    }
  });

  it("projects only authenticated maintenance notices to connected and late LAN guests", async () => {
    const { handle, base, post, heartbeat } = await setup();
    const adminPath = "/api/storage/maintenance/beta-announcement";
    try {
      const guest = await heartbeat(10);
      const guestCookie = cookieOf(guest);
      expect((await ownOverview(guest)).announcement).toBeNull();
      const input = {
        action: "setAnnouncement",
        announcement: "Synthetische Wartung",
        deadlineAt: Date.now() + 60_000,
        important: true,
      };
      expect((await post(adminPath, input, guestCookie)).status).toBe(401);
      const auth = await post("/api/storage/maintenance/auth/login", {
        password: maintenancePassword,
      });
      expect(auth.status).toBe(200);
      const cookie = cookieOf(auth);
      const { csrfToken } = (await auth.json()) as { csrfToken: string };
      expect((await post(adminPath, input, cookie)).status).toBe(403);
      expect((await post(adminPath, input, cookie, csrfToken)).status).toBe(
        200,
      );
      const current = await ownOverview(await heartbeat(10, guestCookie));
      const late = await ownOverview(await heartbeat(11));
      expect(current.announcement).toEqual({
        text: input.announcement,
        deadlineAt: input.deadlineAt,
        important: true,
      });
      expect(late.announcement).toEqual(current.announcement);

      const moved = {
        ...input,
        deadlineAt: input.deadlineAt + 60_000,
        announcement: "Verschoben",
      };
      expect((await post(adminPath, moved, cookie, csrfToken)).status).toBe(
        200,
      );
      const revision = await ownOverview(
        await fetch(base + "/api/server/overview"),
      );
      expect(revision.announcement).toMatchObject({
        text: "Verschoben",
        deadlineAt: moved.deadlineAt,
      });
      expect(
        (
          await post(
            adminPath,
            { ...moved, announcement: null },
            cookie,
            csrfToken,
          )
        ).status,
      ).toBe(200);
      expect(
        (await ownOverview(await heartbeat(10, guestCookie))).announcement,
      ).toBeNull();

      // Every committed change must survive even without a poll between writes.
      for (const announcement of [
        "Aufbau",
        "Wiedereröffnung",
        "Wiedereröffnung",
        null,
      ]) {
        expect(
          (await post(adminPath, { ...moved, announcement }, cookie, csrfToken))
            .status,
        ).toBe(200);
      }
      const history = await ownOverview(await heartbeat(10, guestCookie));
      expect(history.events.slice(0, 3)).toEqual([
        expect.objectContaining({ kind: "announcementChanged" }),
        expect.objectContaining({
          text: "Wiedereröffnung",
          deadlineAt: moved.deadlineAt,
        }),
        expect.objectContaining({ text: "Aufbau" }),
      ]);
      // A stale deadline must be rejected rather than silently discarding the message.
      expect(
        (
          await post(
            adminPath,
            { ...moved, deadlineAt: Date.now() - 1 },
            cookie,
            csrfToken,
          )
        ).status,
      ).toBe(409);
      const expired = await ownOverview(await heartbeat(10, guestCookie));
      expect(expired.announcement).toBeNull();
      expect(expired.players).toHaveLength(2);
      expect(JSON.stringify(expired)).not.toMatch(
        /csrfToken|accountId|sessionToken|credential/,
      );
    } finally {
      await handle.close();
    }
  });
});
