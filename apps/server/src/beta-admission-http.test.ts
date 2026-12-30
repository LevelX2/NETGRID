import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import { AccountMatchStatisticsService } from "./account-statistics";
import { SERVER_BUILD_INFO } from "./server-build-info";
import { createNetgridHttpServer } from "./http-server";
import { StorageError } from "./storage-sqlite";
import { BetaAdministrationStore } from "./beta-administration";
import type { BetaAdmissionSnapshot } from "./beta-player-admission";
import { loadDeploymentConfig } from "./internet-hardening";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

const origin = "https://play.netgrid.example";
const password = "Synthetic beta test password 2026!";
const deck = {
  runnerDeckSnapshotId: "standard_standard_runner_bit_denial_lock_1.1.0",
  corpDeckSnapshotId: "standard_standard_corp_cheap_bag_tricks_1.1.0",
};
const create = {
  hostSide: "corp",
  mode: "human_vs_human",
  isPublic: false,
  participantADecks: deck,
  countdownSeconds: 3,
};

async function fixture(
  betaPath?: string,
  webUpdates?: import("./web-update").UpdateChannel,
  serviceOptions?: ConstructorParameters<typeof MultiplayerService>[1],
) {
  let now = Date.now();
  const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
    tokenSalt: "isolated-beta-test",
    passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
  });
  const admin = await accountAuth.bootstrapAdmin({
    loginName: "betadmin",
    displayName: "Admin",
    password,
  });
  const profiles = await Promise.all(
    Array.from({ length: 22 }, (_, i) =>
      accountAuth.createAccountWithPassword({
        loginName: `test${i}`,
        displayName: `Synthetic${i}`,
        password,
      }),
    ),
  );
  const deploymentConfig = loadDeploymentConfig({
    NETGRID_DEPLOYMENT_PROFILE: "private_internet",
    NETGRID_WEB_BASE_URL: origin,
    NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
    NETGRID_ALLOWED_ORIGINS: origin,
    NETGRID_TOKEN_SALT: "isolated-beta-test",
  } as NodeJS.ProcessEnv);
  const matchStorage = new InMemoryMatchStorage();
  const accountStatistics = new AccountMatchStatisticsService();
  async function start() {
    const handle = createNetgridHttpServer(
      new MultiplayerService(matchStorage, serviceOptions),
      {
        accountAuth,
        accountStatistics,
        deploymentConfig,
        betaNow: () => now,
        ...(webUpdates ? { webUpdates } : {}),
        betaMetrics: () => null,
        ...(betaPath
          ? {
              betaStore: new BetaAdministrationStore<BetaAdmissionSnapshot>(
                betaPath,
              ),
            }
          : {}),
      },
    );
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    await handle.accountStatisticsReady;
    const port = handle.server.address();
    if (!port || typeof port === "string") throw Error("No isolated HTTP port");
    return { handle, base: `http://127.0.0.1:${port.port}` };
  }
  let server = await start();
  function headers(player: (typeof profiles)[number]) {
    return {
      origin,
      "content-type": "application/json",
      cookie: `ng_account_session=${player.session.sessionToken}`,
      "x-netgrid-csrf": player.session.csrfToken,
    };
  }
  function call(
    path: string,
    player: (typeof profiles)[number],
    body?: object,
  ) {
    return fetch(server.base + path, {
      headers: headers(player),
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    });
  }
  const action = (i: number, body: object) =>
    call("/api/account/beta", profiles[i]!, {
      connectionId: `dot-test-connection-${i}`,
      ...body,
    });
  return {
    admin,
    profiles,
    accountStatistics,
    get base() {
      return server.base;
    },
    headers,
    call,
    action,
    get handle() {
      return server.handle;
    },
    restart: async () => {
      await server.handle.close();
      server = await start();
    },
    advance: (delta: number) => {
      now += delta;
    },
  };
}

describe("private beta with isolated accounts and real HTTP/WS ports", () => {
  it("persists validated interruption policy under admin permission", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-match-policy-"));
    const f = await fixture(join(dir, "beta.sqlite"));
    const admin = (settings: object, actor = f.admin) => f.call("/api/account/beta/admin", actor, {
      action: "configure", settings,
    });
    try {
      const initial = await admin({});
      expect(initial.status).toBe(200);
      expect((await initial.json()).settings).toMatchObject({
        matchInterruptVisibilityMs: 30_000, humanAiPreparationTimeoutMs: 300_000,
        humanAiRegularTimeoutMs: 86_400_000, humanHumanAbortAfterMs: 300_000,
        humanHumanPauseTimeoutMs: 172_800_000, fullStorageReconnectGraceMs:300_000, matchInactivityWarningMs: 1_500_000,
        matchInactivityTimeoutMs: 1_800_000, maxActiveMatchesPerAccount: 1,
        maxStoredHumanMatchesPerHost: 5, maxStoredAiMatchesPerAccount: 1, consciousStorageDays: 100,
      });
      const update = { matchInterruptVisibilityMs: 15_000, humanAiPreparationTimeoutMs: 60_000,
        humanHumanAbortAfterMs: 120_000, fullStorageReconnectGraceMs:90_000, maxStoredHumanMatchesPerHost: 3, consciousStorageDays: 37 };
      expect((await admin(update, f.profiles[0]!)).status).toBe(403);
      expect((await admin(update)).status).toBe(200);
      for (const invalid of [{ matchInterruptVisibilityMs: 0 }, { humanHumanPauseTimeoutMs: 100_000 }, {fullStorageReconnectGraceMs:15_000}, {fullStorageReconnectGraceMs:172_800_000},
        { matchInactivityWarningMs: 1_900_000 }, { maxActiveMatchesPerAccount: 101 }, { humanAiRegularTimeoutMs: 604_800_001 },
        { consciousStorageDays: 0 }, { consciousStorageDays: 1.5 }, { consciousStorageDays: 3651 }, { consciousStorageDays: "37" }])
        expect((await admin(invalid)).ok).toBe(false);
      await f.restart();
      expect((await (await admin({})).json()).settings).toMatchObject(update);
      expect((await (await admin({})).json()).settings.maxActiveMatchesPerAccount).toBe(1);
    } finally { await f.handle.close(); await rm(dir, { recursive: true, force: true }); }
  });

  it("shares update events without control data and distinguishes reconnects, reservations and lost access", async () => {
    let at: number | null = Date.now() + 120000;
    const f = await fixture(undefined, {
      held: () => false,
      ready: () => false,
      query: async () => ({ at, commit: "private-control", affected: true }),
    });
    try {
      const player = f.profiles[0]!;
      const snapshot = async () =>
        (
          await f.call("/api/server/overview", player, {
            connectionId: "overview-user-test",
          })
        ).json();
      const totals = async () =>
        (await (await f.call("/api/account/beta/admin", f.admin)).json())
          .totals;
      const poll = () => f.call("/api/account/web-update", player);
      await f.action(0, { action: "join" });
      await poll();
      await poll();
      const initial = await snapshot();
      expect(initial.selfIndex).toBe(0);
      expect(initial.events.map((e: { kind: string }) => e.kind)).toEqual([
        "updateScheduled",
        "join",
        "serverStarted",
      ]);
      expect(JSON.stringify(initial)).not.toContain("private-control");
      await f.action(0, { action: "disconnect" });
      expect(await totals()).toMatchObject({
        occupiedSeats: 1,
        connectedSeats: 0,
        reservedSeats: 1,
        offeredSeats: 0,
        waiting: 0,
      });
      f.advance(12000);
      await f.action(0, { action: "presence" });
      expect((await snapshot()).events).toEqual(initial.events);
      at = null;
      await poll();
      expect((await snapshot()).events[0].kind).toBe("updateCancelled");
      await f.action(1, { action: "join" });
      f.advance(15 * 60000);
      await f.action(1, { action: "join" });
      expect(await snapshot()).toMatchObject({
        announcementOnly: true,
        players: [],
        events: [],
      });
      const peer = await (
        await f.call("/api/server/overview", f.profiles[1]!)
      ).json();
      expect(peer.players).toEqual([
        { displayName: "Synthetic1", guest: false, status: "online" },
      ]);
    } finally {
      await f.handle.close();
    }
  });

  it("updates the waiting room only on a change and tolerates a missed check", async () => {
    const f = await fixture();
    try {
      await Promise.all(
        Array.from({ length: 20 }, (_, i) => f.action(i, { action: "join" })),
      );
      const check = async (knownRevision: string) =>
        (
          await f.action(20, {
            action: "presence",
            waitingRoom: true,
            knownRevision,
          })
        ).json();
      const first = await (
        await f.action(20, { action: "join", waitingRoom: true })
      ).json();
      expect(first).toMatchObject({
        state: "waiting",
        queuePosition: 1,
        revision: expect.any(String),
      });
      expect(first).not.toHaveProperty("players");
      expect(first).not.toHaveProperty("events");
      f.advance(15000);
      expect(await check(first.revision)).toEqual({
        unchanged: true,
        serverTime: first.serverTime + 15000,
      });
      f.advance(30000);
      expect(await check(first.revision)).toEqual({
        unchanged: true,
        serverTime: first.serverTime + 45000,
      });
      const saved = await f.call("/api/account/beta/admin", f.admin, {
        action: "setAnnouncement",
        announcement: "Maintenance soon",
        important: true,
      });
      expect(saved.ok).toBe(true);
      const changed = await check(first.revision);
      expect(changed.announcement).toMatchObject({
        text: "Maintenance soon",
        important: true,
      });
      expect(changed.revision).not.toEqual(first.revision);
      await f.call("/api/account/beta/admin", f.admin, {
        action: "release",
        accountId: f.profiles[0]!.account.accountId,
      });
      const offer = await check(changed.revision);
      expect(offer).toMatchObject({
        state: "offered",
        offerId: expect.any(String),
      });
      expect(
        (await f.call("/api/matches", f.profiles[20]!, create)).status,
      ).toBe(409);
      const accepted = await f.action(20, {
        action: "accept",
        waitingRoom: true,
        offerId: offer.offerId,
      });
      expect(await accepted.json()).toMatchObject({ state: "seated" });
    } finally {
      await f.handle.close();
    }
  });

  it("opens beta registration only for players and queues them at capacity", async () => {
    const f = await fixture();
    const policy = async () =>
      (await fetch(f.base + "/api/account/access-policy")).json();
    const configure = (settings: object, actor = f.admin) =>
      f.call("/api/account/beta/admin", actor, {
        action: "configure",
        settings,
      });
    const register = (name = "Newcomer", source = origin) =>
      fetch(f.base + "/api/account/register", {
        method: "POST",
        headers: { origin: source, "content-type": "application/json" },
        body: JSON.stringify({
          loginName: name,
          displayName: name,
          password,
          role: "admin",
          priority: true,
          email: "unverified@example.org",
        }),
      });
    try {
      expect(await policy()).toMatchObject({ selfRegistrationOpen: false });
      expect((await register()).status).toBe(409);
      expect(
        (await configure({ selfRegistrationOpen: true }, f.profiles[0]!))
          .status,
      ).toBe(403);
      expect(
        (await configure({ selfRegistrationOpen: true, limit: 1 })).ok,
      ).toBe(true);
      expect(await policy()).toMatchObject({ selfRegistrationOpen: true });
      expect(
        (await register("Newcomer", "https://foreign.example")).status,
      ).toBe(403);
      await f.action(0, { action: "join" });
      const response = await register();
      expect(response.status).toBe(201);
      const { account, csrfToken } = await response.json();
      expect(account).toMatchObject({ loginName: "Newcomer", role: "user" });
      const headers = {
        origin,
        "content-type": "application/json",
        cookie: response.headers.get("set-cookie")!.split(";")[0]!,
        "x-netgrid-csrf": csrfToken,
      };
      const join = await fetch(f.base + "/api/account/beta", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "join",
          connectionId: "new-player-connection",
        }),
      });
      expect(await join.json()).toMatchObject({
        state: "waiting",
        position: 1,
      });
      expect((await register()).status).toBe(400);
      for (let n = 0; n < 3; n++) expect((await register()).status).toBe(400);
      const blocked = await register("Another");
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
      expect((await configure({ registrationOpen: false })).ok).toBe(true);
      expect(await policy()).toMatchObject({ selfRegistrationOpen: false });
      expect((await register("Another")).status).toBe(409);
      expect(
        (
          await configure({
            registrationOpen: true,
            selfRegistrationOpen: false,
          })
        ).ok,
      ).toBe(true);
      expect((await register("Another")).status).toBe(409);
      expect(
        (await fetch(f.base + "/api/account/session", { headers })).ok,
      ).toBe(true);
    } finally {
      await f.handle.close();
    }
  });

  it("allows login but only 20 players; reserves one exclusive offer at a time", async () => {
    const f = await fixture();
    try {
      const concurrent = await Promise.all(
        Array.from({ length: 21 }, (_, i) => f.action(i, { action: "join" })),
      );
      expect(concurrent.every((r) => r.ok)).toBe(true);
      const states = await Promise.all(concurrent.map((r) => r.json()));
      expect(states.filter((entry) => entry.state === "seated")).toHaveLength(
        20,
      );
      expect(states.filter((entry) => entry.state === "waiting")).toHaveLength(
        1,
      );
      const waiting = states.findIndex((entry) => entry.state === "waiting");
      const seated = states.findIndex((entry) => entry.state === "seated");
      expect(
        (
          await (
            await f.call("/api/account/session", f.profiles[waiting]!)
          ).json()
        ).account,
      ).toBeDefined();
      expect(states[waiting]).toMatchObject({
        used: 20,
        limit: 20,
        queuePosition: 1,
      });
      expect(
        (await f.call("/api/matches", f.profiles[waiting]!, create)).status,
      ).toBe(409);
      const overviewResponse = await f.call(
        "/api/server/overview",
        f.profiles[waiting]!,
        { connectionId: "waiting-overview-1234" },
      );
      expect(await overviewResponse.json()).toMatchObject({
        players: [],
        events: [],
      });
      expect(
        (await f.call("/api/account/beta/admin", f.profiles[waiting]!)).status,
      ).toBe(403);
      expect(
        (
          await f.call("/api/account/beta/admin", f.admin, {
            action: "updateAccount",
            accountId: f.profiles[21]!.account.accountId,
            priority: true,
            note: "Private beta note",
          })
        ).status,
      ).toBe(200);
      expect(
        await (await f.action(21, { action: "join" })).json(),
      ).toMatchObject({ state: "waiting", queuePosition: 1 });
      const socket = new WebSocket(f.base.replace("http:", "ws:") + "/ws", {
        origin,
        headers: { cookie: f.headers(f.profiles[waiting]!).cookie },
      });
      try {
        expect(
          (await once(socket, "open", { signal: AbortSignal.timeout(2000) }))
            .length,
        ).toBe(0);
        const message = once(socket, "message", {
          signal: AbortSignal.timeout(2000),
        });
        socket.send(
          JSON.stringify({
            type: "join_match",
            payload: {
              matchId: "synthetic-match",
              side: "corp",
              sessionToken: "irrelevant",
            },
          }),
        );
        expect(JSON.parse(String((await message)[0]))).toMatchObject({
          type: "error",
          payload: { diagnosticCode: "beta_play_access_required" },
        });
      } finally {
        socket.terminate();
      }
      expect(
        (
          await f.call("/api/account/beta/admin", f.admin, {
            action: "release",
            accountId: f.profiles[seated]!.account.accountId,
          })
        ).status,
      ).toBe(200);
      const offered = await (
        await f.call("/api/account/beta", f.profiles[21]!)
      ).json();
      expect(offered).toMatchObject({ state: "offered" });
      expect(offered.offerExpiresAt - offered.serverTime).toBe(90_000);
      expect(
        (await (await f.call("/api/account/beta/admin", f.admin)).json())
          .totals,
      ).toMatchObject({
        occupiedSeats: 19,
        connectedSeats: 19,
        reservedSeats: 0,
        offeredSeats: 1,
        waiting: 1,
      });
      expect(
        JSON.stringify(
          await (
            await f.call("/api/account/beta", f.profiles[waiting]!)
          ).json(),
        ),
      ).not.toContain("Private beta note");
      f.advance(90_000);
      const next = await (
        await f.call("/api/account/beta", f.profiles[waiting]!)
      ).json();
      expect(next).toMatchObject({ state: "offered" });
      expect(
        await (
          await f.action(21, { action: "accept", offerId: offered.offerId })
        ).json(),
      ).toMatchObject({ state: "outside" });
      expect(
        await (
          await f.action(waiting, { action: "accept", offerId: next.offerId })
        ).json(),
      ).toMatchObject({ state: "seated", used: 20 });
    } finally {
      await f.handle.close();
    }
  });

  it("offers a seat immediately on explicit logout of the last device only", async () => {
    const f = await fixture();
    try {
      await f.call("/api/account/beta/admin", f.admin, {
        action: "configure",
        settings: { limit: 1 },
      });
      await f.action(0, { action: "join" });
      await f.action(1, { action: "join" });
      const login = await fetch(f.base + "/api/account/login", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ loginName: "test0", password }),
      });
      expect(login.status).toBe(200);
      const headers = {
        origin,
        "content-type": "application/json",
        cookie: login.headers.get("set-cookie")!.split(";")[0]!,
        "x-netgrid-csrf": (await login.json()).csrfToken,
      };
      const second = await fetch(f.base + "/api/account/beta", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "presence",
          connectionId: "new-device-connection",
        }),
      });
      expect(await second.json()).toMatchObject({
        state: "seated",
        connectedCount: 2,
      });
      expect((await f.call("/api/account/logout", f.profiles[0]!, {})).ok).toBe(
        true,
      );
      expect(
        await (await f.action(1, { action: "presence" })).json(),
      ).toMatchObject({ state: "waiting" });
      expect(
        (
          await fetch(f.base + "/api/account/logout", {
            method: "POST",
            headers,
            body: "{}",
          })
        ).ok,
      ).toBe(true);
      expect(
        await (await f.action(1, { action: "presence" })).json(),
      ).toMatchObject({ state: "offered" });
    } finally {
      await f.handle.close();
    }
  });

  it("enforces one live match and separates capacity, new matches, and registration", async () => {
    const f = await fixture();
    try {
      const user = f.profiles[0]!;
      await f.action(0, { action: "join" });
      const request = () => f.call("/api/matches", user, create);
      const results = await Promise.all([request(), request()]);
      const codes = results.map((r) => r.status).sort();
      expect(codes).toEqual([201, 409]);
      const { matchId } = await results.find((r) => r.status === 201)!.json();
      expect(
        await (await f.call("/api/account/beta", user)).json(),
      ).toMatchObject({ state: "seated", matchId });
      expect(
        (
          await f.call("/api/account/beta/admin", f.admin, {
            action: "configure",
            settings: {
              limit: 1,
              newMatchesOpen: false,
              registrationOpen: false,
            },
          })
        ).status,
      ).toBe(200);
      expect(
        (await f.call(`/api/account/matches/${matchId}/rejoin`, user, {}))
          .status,
      ).toBe(200);
      expect(
        (await f.call("/api/account/invites/synthetic/accept", user, {}))
          .status,
      ).toBe(409);
    } finally {
      await f.handle.close();
    }
  });
  it("releases the human-AI match binding on unscored abort and expiry, not the existing beta seat", async () => {
    let now = Date.parse("2026-12-24T12:00:00Z");
    const f = await fixture(undefined, undefined, { now: () => new Date(now).toISOString() });
    try {
      const user = f.profiles[0]!;
      await f.action(0, { action: "join" });
      const game = { ...create, mode: "human_runner_vs_corp_ai", hostSide: "runner", aiPacingMode: "manual" };
      async function start(isPublic: boolean) {
        const response = await f.call("/api/matches", user, {...game,isPublic});
        expect(response.status).toBe(201);
        return response.json();
      }
      const first = await start(true);
      expect(first.canAbortWithoutRating).toBe(true);
      const aborted = await f.call(`/api/matches/${first.matchId}/abort`,user,{
        side:"runner",sessionToken:first.hostSessionToken,knownMatchVersion:first.matchVersion,
      });
      expect(aborted.status).toBe(200);
      expect((await aborted.json()).actorPayload.lifecycleResult.reason).toBe("match_aborted");
      expect(await (await f.call("/api/account/beta",user)).json()).toMatchObject({state:"seated",matchId:null});
      const second = await start(false);
      await f.handle.service.setConnected(second.matchId,"runner",second.hostSessionToken,true);
      await f.handle.service.setConnected(second.matchId,"runner",second.hostSessionToken,false);
      now += 300_000;
      await f.handle.service.advanceHumanAiPresence(second.matchId);
      expect(await (await f.call("/api/account/beta",user)).json()).toMatchObject({state:"seated",matchId:null});
      expect(await f.accountStatistics.gameResultsForAccount(user.account.accountId)).toEqual([]);
      expect((await start(true)).matchId).not.toBe(second.matchId);
    } finally { await f.handle.close(); }
  });

  it("switches new AI-vs-AI games off without touching running ones or games against the AI", async () => {
    const f = await fixture();
    try {
      const [observer, player] = [f.profiles[0]!, f.profiles[1]!];
      const aiVsAi = {
        hostSide: "runner",
        mode: "ai_vs_ai",
        isPublic: false,
        aiPacingMode: "manual",
        participantADecks: deck,
        participantBDecks: deck,
      };
      const closed = {
        error: {
          code: "bad_request",
          diagnosticCode: "beta_ai_vs_ai_closed",
        },
      };
      await f.action(0, { action: "join" });
      await f.action(1, { action: "join" });
      const started = await f.call("/api/matches", observer, aiVsAi);
      expect(started.status).toBe(201);
      const { matchId, hostSessionToken } = await started.json();
      expect(
        (
          await f.call("/api/account/beta/admin", f.admin, {
            action: "configure",
            settings: { aiVsAiOpen: false },
          })
        ).status,
      ).toBe(200);
      expect(
        await (await f.call("/api/account/beta", player)).json(),
      ).toMatchObject({ newMatchesOpen: true, aiVsAiOpen: false });

      const rejected = await f.call("/api/matches", player, aiVsAi);
      expect(rejected.status).toBe(409);
      expect(await rejected.json()).toEqual(closed);
      const running = { side: "runner", sessionToken: hostSessionToken };
      expect(
        (
          await f.call(`/api/matches/${matchId}/ai-advance`, observer, {
            ...running,
            mode: "single_step",
          })
        ).status,
      ).toBe(200);
      for (const action of ["recreate", "series-next"]) {
        const again = await f.call(
          `/api/matches/${matchId}/${action}`,
          observer,
          running,
        );
        expect(again.status).toBe(409);
        expect(await again.json()).toEqual(closed);
      }
      expect(
        (
          await f.call("/api/matches", player, {
            ...aiVsAi,
            mode: "human_runner_vs_corp_ai",
          })
        ).status,
      ).toBe(201);
    } finally {
      await f.handle.close();
    }
  }, 30_000);

  it("frees the AI place and account lock when participant binding fails", async () => {
    const f = await fixture();
    try {
      const player = f.profiles[0]!;
      const game = {
        ...create,
        mode: "human_corp_vs_runner_ai",
        aiPacingMode: "manual",
      };
      const configured = await f.call("/api/account/beta/admin", f.admin, {
        action: "configure",
        settings: { aiMatchLimit: 1 },
      });
      expect(configured.status).toBe(200);
      await f.action(0, { action: "join" });
      vi.spyOn(
        f.accountStatistics,
        "bindAuthenticatedParticipant",
      ).mockRejectedValueOnce(
        new StorageError("storage_temporarily_unavailable", "binding failed"),
      );
      expect((await f.call("/api/matches", player, game)).status).toBe(503);
      expect(
        await (await f.call("/api/account/beta", player)).json(),
      ).toMatchObject({ aiMatchesInUse: 0, matchId: null });
      expect((await f.call("/api/matches", player, game)).status).toBe(201);
    } finally {
      await f.handle.close();
    }
  }, 30_000);

  it("limits new AI games but lets running series and returning players continue", async () => {
    const f = await fixture();
    try {
      const users = f.profiles.slice(0, 2);
      const configure = async (aiMatchLimit: number | null) =>
        expect(
          (
            await f.call("/api/account/beta/admin", f.admin, {
              action: "configure",
              settings: { aiMatchLimit },
            })
          ).status,
        ).toBe(200);
      const againstAi = {
        ...create,
        mode: "human_corp_vs_runner_ai",
        aiPacingMode: "manual",
        settings: { matchFormat: "two_game_side_swap", seriesGamesPlanned: 2 },
      };
      const full = {
        error: {
          code: "ai_match_limit_reached",
          diagnosticCode: "beta_ai_match_limit_reached",
        },
      };
      await configure(1);
      await f.action(0, { action: "join" });
      await f.action(1, { action: "join" });

      // Both requests compete for the last place.
      const starts = await Promise.all(
        users.map((user) => f.call("/api/matches", user, againstAi)),
      );
      expect(starts.map(({ status }) => status).sort()).toEqual([201, 409]);
      const winner = starts.findIndex(({ status }) => status === 201);
      const player = users[winner]!;
      const other = users[1 - winner]!;
      expect(await starts[1 - winner]!.json()).toEqual(full);
      expect(
        await (await f.call("/api/account/beta", other)).json(),
      ).toMatchObject({ aiMatchLimit: 1, aiMatchesInUse: 1 });
      expect(
        await (await f.call("/api/account/beta/admin", f.admin)).json(),
      ).toMatchObject({
        settings: { aiMatchLimit: 1 },
        totals: { aiMatchesInUse: 1 },
      });
      const viaPlayMode = await f.call("/api/matches", other, {
        ...create,
        mode: undefined,
        playMode: "human_vs_ai",
        humanSide: "corp",
      });
      expect(await viaPlayMode.json()).toEqual(full);
      expect((await f.call("/api/matches", other, create)).status).toBe(201);

      // Even without any place for new games, this player may go on.
      await configure(0);
      const game = await starts[winner]!.json();
      expect(
        (
          await f.call(
            `/api/account/matches/${game.matchId}/rejoin`,
            player,
            {},
          )
        ).status,
      ).toBe(200);
      const rejoined = await (
        await f.call(`/api/account/matches/${game.matchId}/rejoin`, player, {})
      ).json();
      const access = {
        side: game.hostSide,
        sessionToken: rejoined.sessionToken ?? rejoined.hostSessionToken,
      };
      const base = `/api/matches/${game.matchId}`;
      expect(
        (await f.call(base + "/forfeit", player, { ...access, scope: "game" }))
          .status,
      ).toBe(200);
      const next = await f.call(base + "/series-next", player, access);
      expect(next.status).toBe(201);
      const second = await next.json();
      const secondAccess = {
        side: second.hostSide,
        sessionToken: second.hostSessionToken,
      };
      const secondBase = `/api/matches/${second.matchId}`;
      expect(
        (
          await f.call(secondBase + "/forfeit", player, {
            ...secondAccess,
            scope: "game",
          })
        ).status,
      ).toBe(200);

      // A rematch is a new game. It works again once there is a place.
      const rematch = () =>
        f.call(secondBase + "/recreate", player, secondAccess);
      const rejected = await rematch();
      expect(rejected.status).toBe(409);
      expect(await rejected.json()).toEqual(full);
      await configure(1);
      expect((await rematch()).status).toBe(201);
      expect(
        await (await f.call("/api/account/beta", player)).json(),
      ).toMatchObject({ aiMatchesInUse: 1 });
    } finally {
      await f.handle.close();
    }
  }, 30_000);

  it("lets a player leave or replay a game blocked by an AI error despite a full server", async () => {
    const f = await fixture(undefined, undefined, {
      chooseAiAction: () => {
        throw Error("fixture_ai_failure");
      },
    });
    try {
      const player = f.profiles[0]!;
      await f.action(0, { action: "join" });
      const created = await f.call("/api/matches", player, {
        ...create,
        mode: "human_corp_vs_runner_ai",
        aiPacingMode: "manual",
        settings: { matchFormat: "two_game_side_swap", seriesGamesPlanned: 2 },
      });
      expect(created.status).toBe(201);
      await f.call("/api/account/beta/admin", f.admin, {
        action: "configure",
        settings: { aiMatchLimit: 0 },
      });
      // The Runner AI decides first about its opening hand.
      const block = async (game: {
        matchId: string;
        hostSide: "runner" | "corp";
        hostSessionToken: string;
      }) => {
        const access = {
          side: game.hostSide,
          sessionToken: game.hostSessionToken,
        };
        const base = `/api/matches/${game.matchId}`;
        expect(
          (await f.call(base + "/ai-advance", player, access)).status,
        ).toBe(409);
        return { base, access };
      };
      const first = await block(await created.json());
      expect(
        (
          await f.call(first.base + "/ai-void", f.profiles[1]!, first.access)
        ).ok,
      ).toBe(false);
      expect(
        (
          await f.call(first.base + "/ai-void", player, {
            ...first.access,
            continueSeries: true,
          })
        ).status,
      ).toBe(200);
      const next = await f.call(
        first.base + "/series-next",
        player,
        first.access,
      );
      expect(next.status).toBe(201);
      const replay = await next.json();
      expect(replay).toMatchObject({
        hostSide: first.access.side,
        seriesGame: { gameNumber: 1 },
      });
      const second = await block(replay);
      expect(
        (await f.call(second.base + "/ai-void", player, second.access)).status,
      ).toBe(200);
      expect(
        await (await f.call("/api/account/beta", player)).json(),
      ).toMatchObject({ aiMatchesInUse: 0 });
      const statistics = await (
        await f.call("/api/account/statistics", player)
      ).json();
      expect(JSON.stringify(statistics)).not.toMatch(
        /"(?:gamesPlayed|losses|abandoned)":[1-9]/,
      );
    } finally {
      await f.handle.close();
    }
  }, 30_000);

  it("publishes a manual release channel only on an administrator's request", async () => {
    const f = await fixture();
    try {
      const policy = async () =>
        (await fetch(f.base + "/api/account/access-policy")).json();
      const shown = async () => (await policy()).releaseChannel;
      expect((await policy()).serverVersion).toEqual({
        productVersion: SERVER_BUILD_INFO.productVersion,
        buildNumber: SERVER_BUILD_INFO.buildNumber,
      });
      const choose = async (channel: unknown, actor = f.admin) =>
        (
          await f.call("/api/account/beta/admin", actor, {
            action: "setReleaseChannel",
            channel,
          })
        ).status;
      expect(await shown()).toBeNull();
      expect(await choose("stable", f.profiles[0]!)).toBe(403);
      expect(await choose("nightly")).toBe(409);
      expect(await shown()).toBeNull();
      expect(await choose("stable")).toBe(200);
      expect(await shown()).toBe("stable");
      expect(await choose(null)).toBe(200);
      expect(await shown()).toBeNull();
    } finally {
      await f.handle.close();
    }
  });

  it("publishes the operator's legal texts signed out and only as an administrator", async () => {
    const f = await fixture();
    try {
      const shown = async () =>
        (await (await fetch(f.base + "/api/account/access-policy")).json())
          .legalPages;
      const save = async (texts: object, actor = f.admin) =>
        (
          await f.call("/api/account/beta/admin", actor, {
            action: "setLegalPages",
            ...texts,
          })
        ).status;
      const empty = {
        imprint: "",
        privacyDe: "",
        privacyEn: "",
        privacyFr: "",
        termsDe: "",
        termsEn: "",
        termsFr: "",
      };
      const texts = {
        ...empty,
        imprint: "Rin Beispiel",
        privacyDe: "## Zweck\nSpielen",
        privacyFr: "## But\nJouer",
        termsDe: "Fair spielen",
      };
      const { termsEn: _, ...incomplete } = texts;
      expect(await shown()).toEqual(empty);
      expect(await save(texts, f.profiles[0]!)).toBe(403);
      expect(await save(incomplete)).toBe(409);
      expect(await save({ ...texts, imprint: "x".repeat(4_001) })).toBe(409);
      expect(await save({ ...texts, termsDe: "x".repeat(15_001) })).toBe(409);
      expect(await shown()).toEqual(empty);
      expect(
        await save({
          ...texts,
          imprint: " Rin Beispiel\n",
          privacyDe: "## Zweck\r\nSpielen",
        }),
      ).toBe(200);
      expect(await shown()).toEqual(texts);
      expect(await save(empty)).toBe(200);
      expect(await shown()).toEqual(empty);
    } finally {
      await f.handle.close();
    }
  });

  it("does not offer the synchronous simulation on the internet server", async () => {
    const f = await fixture();
    try {
      await f.action(0, { action: "join" });
      for (const account of [f.profiles[0]!, f.admin])
        expect(
          (
            await f.call("/api/simulations/ai-vs-ai", account, {
              maxActions: 1,
            })
          ).status,
        ).toBe(404);
    } finally {
      await f.handle.close();
    }
  });

  it("lets only seated players watch a public game", async () => {
    const f = await fixture();
    try {
      const [player, spectator, outside] = f.profiles;
      await f.action(0, { action: "join" });
      await f.action(1, { action: "join" });
      const started = await f.call("/api/matches", player!, {
        hostSide: "runner",
        mode: "human_runner_vs_corp_ai",
        isPublic: true,
        aiPacingMode: "manual",
        participantADecks: deck,
        participantBDecks: deck,
      });
      expect(started.status).toBe(201);
      const { matchId } = await started.json();
      const path = `/api/public/matches/${matchId}/spectator`;
      expect((await fetch(f.base + path)).status).toBe(401);
      expect((await f.call(path, outside!)).status).toBe(403);
      const live = await f.call(path, spectator!);
      expect(live.status).toBe(200);
      const { version, status, view } = await live.json();
      expect(status).toBe("active");
      expect(view.openHands).toBe(false);
      // Every spectator receives the same shared response.
      expect(
        await (await f.call(`${path}?version=${version}`, player!)).json(),
      ).toEqual({ version, status: "unchanged" });
      // Only the players of the match learn who is watching it.
      const summary = async (index: number) =>
        (await (await f.action(index, { action: "presence" })).json())
          .overviewSummary;
      expect((await summary(0)).spectatorCounts).toEqual({ [matchId]: 1 });
      expect(await summary(1)).not.toHaveProperty("spectatorCounts");
      const administration = await (
        await f.call("/api/account/beta/admin", f.admin)
      ).json();
      expect(
        administration.accounts
          .filter((row: { area: string }) => row.area === "watching")
          .map((row: { accountId: string }) => row.accountId),
      ).toEqual([spectator!.account.accountId]);
      await f.action(1, { action: "disconnect" });
      f.advance(12_000);
      expect((await f.call(path, spectator!)).status).toBe(403);
    } finally {
      await f.handle.close();
    }
  });

  it("keeps a private practice game out of the public lobby and resumes it after actual seat expiry", async () => {
    const f = await fixture();
    try {
      const user = f.profiles[0]!;
      const heartbeat = async () =>
        (
          await f.call("/api/server/overview", user, {
            connectionId: "practice-overview-1",
          })
        ).json();
      await f.action(0, { action: "join" });
      await heartbeat();
      const lobby = await f.call("/api/matches", user, {
        ...create,
        isPublic: true,
        lobbyOptions: { access: "public", tags: [] },
      });
      expect(lobby.status).toBe(201);
      const { matchId: lobbyId } = await lobby.json();
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({
        area: "lobby",
        matchId: lobbyId,
        expiresAt: expect.any(Number),
      });
      const practice = await f.call("/api/matches", user, {
        ...create,
        mode: "human_corp_vs_runner_ai",
        aiPacingMode: "manual",
      });
      expect(practice.status).toBe(201);
      const { matchId } = await practice.json();
      expect(
        (await f.call(`/api/public/matches/${matchId}/spectator`, user)).status,
      ).toBe(404);
      const visible = await heartbeat();
      expect(visible.players).toMatchObject([{ status: "waiting" }]);
      expect(
        visible.events.filter(
          (e: { kind: string }) => e.kind === "matchStarted",
        ),
      ).toHaveLength(0);
      expect((await f.call("/api/matches", user, create)).status).toBe(409);
      await f.call("/api/account/beta/admin", f.admin, {
        action: "configure",
        settings: { aiWarningMs: 2000, aiIdleMs: 4000 },
      });
      f.advance(2000);
      expect(
        await (
          await f.action(0, { action: "activity", confirmation: true })
        ).json(),
      ).toMatchObject({
        area: "ai",
        warning: true,
        matchId,
      });
      f.advance(2000);
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({ state: "outside" });
      const rejoin = () =>
        f.call(`/api/account/matches/${matchId}/rejoin`, user, {});
      expect((await rejoin()).status).toBe(409);
      await f.action(0, { action: "join" });
      const resumed = await rejoin();
      expect(resumed.status).toBe(200);
      expect(await resumed.json()).toMatchObject({
        matchId,
        matchStatus: "active",
      });
    } finally {
      await f.handle.close();
    }
  });

  it("publishes an AI opponent only in public events and keeps the AI timeout after a series side swap", async () => {
    const f = await fixture();
    try {
      const user = f.profiles[0]!;
      await f.action(0, { action: "join" });
      const overview = async () =>
        (
          await f.call("/api/server/overview", user, {
            connectionId: "series-overview-1",
          })
        ).json();
      await overview();
      const first = await f.call("/api/matches", user, {
        ...create,
        mode: "human_corp_vs_runner_ai",
        isPublic: true,
        aiPacingMode: "manual",
        settings: { matchFormat: "two_game_side_swap", seriesGamesPlanned: 2 },
      });
      expect(first.status).toBe(201);
      const game = await first.json();
      const active = await overview();
      expect(active.players).toEqual([
        { displayName: "Synthetic0", guest: false, status: "playing" },
      ]);
      expect(active.events).toContainEqual(
        expect.objectContaining({
          kind: "matchStarted",
          displayNames: ["Synthetic0"],
          aiSides: ["runner"],
        }),
      );
      const access = {
        side: game.hostSide,
        sessionToken: game.hostSessionToken,
      };
      const base = `/api/matches/${game.matchId}`;
      expect(
        (await f.call(base + "/forfeit", user, { ...access, scope: "game" }))
          .ok,
      ).toBe(true);
      expect((await overview()).events).toContainEqual(
        expect.objectContaining({
          kind: "matchEnded",
          winnerAi: "runner",
        }),
      );
      const response = await f.call(base + "/series-next", user, access);
      expect(response.status).toBe(201);
      const next = await response.json();
      expect(next.hostSide).toBe("runner");
      expect((await overview()).players).toEqual([
        { displayName: "Synthetic0", guest: false, status: "playing" },
      ]);
      const status = await (await f.action(0, { action: "presence" })).json();
      expect(status).toMatchObject({ matchId: next.matchId, area: "ai" });
      expect(status.expiresAt - status.lastActivityAt).toBe(25 * 60_000);
    } finally {
      await f.handle.close();
    }
  });

  it("does not turn polling into activity and preserves the login after timeout", async () => {
    const f = await fixture();
    try {
      const user = f.profiles[0]!;
      const joined = await (await f.action(0, { action: "join" })).json();
      expect(joined.warningAt - joined.serverTime).toBe(13 * 60_000);
      expect(joined.expiresAt - joined.serverTime).toBe(15 * 60_000);
      // A test-configured short timer keeps the end-to-end scheduler deterministic;
      // the same assertions above verify the actual default intervals.
      await f.call("/api/account/beta/admin", f.admin, {
        action: "configure",
        settings: { menuWarningMs: 2000, menuIdleMs: 4000 },
      });
      f.advance(1999);
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({ state: "seated", warning: false });
      f.advance(1);
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({ state: "seated", warning: true });
      const confirmed = await (
        await f.action(0, { action: "activity", confirmation: true })
      ).json();
      expect(confirmed).toMatchObject({ state: "seated", warning: false });
      f.advance(3999);
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({ state: "seated", warning: true });
      f.advance(1);
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({ state: "outside" });
      expect((await f.call("/api/account/session", user)).status).toBe(200);
    } finally {
      await f.handle.close();
    }
  });
  it("recovers durable occupancy, queue order and private settings after restart", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-beta-restart-"));
    const f = await fixture(join(dir, "accounts.sqlite"));
    try {
      expect(
        (
          await f.call("/api/account/beta/admin", f.admin, {
            action: "configure",
            settings: { limit: 1 },
          })
        ).ok,
      ).toBe(true);
      await f.action(0, { action: "join" });
      await f.action(1, { action: "join" });
      await f.action(2, { action: "join" });
      const granted = await (
        await f.call("/api/account/beta", f.profiles[0]!)
      ).json();
      expect(granted).toMatchObject({ state: "seated", used: 1 });
      await f.restart();
      expect(
        await (await f.call("/api/account/beta", f.profiles[0]!)).json(),
      ).toMatchObject({
        state: "seated",
        limit: 1,
        connectedCount: 0,
        seatSince: granted.seatSince,
        reservationExpiresAt: granted.serverTime + 300_000,
      });
      expect(
        await (await f.call("/api/account/beta", f.profiles[2]!)).json(),
      ).toMatchObject({ state: "waiting", queuePosition: 2 });
      expect(
        await (await f.action(0, { action: "presence" })).json(),
      ).toMatchObject({ state: "seated", connectedCount: 1 });
      expect(
        (
          await f.call("/api/account/beta/admin", f.admin, {
            action: "release",
            accountId: f.profiles[0]!.account.accountId,
          })
        ).ok,
      ).toBe(true);
      const released = f.profiles[0]!;
      expect((await f.call("/api/account/session", released)).status).toBe(200);
      const rejected = await f.call("/api/matches", released, create);
      expect(rejected.status).toBe(409);
      expect(await rejected.json()).toMatchObject({
        error: { diagnosticCode: "beta_play_access_required" },
      });
      expect(
        await (await f.call("/api/account/beta", f.profiles[1]!)).json(),
      ).toMatchObject({ state: "offered", used: 0 });
    } finally {
      await f.handle.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
