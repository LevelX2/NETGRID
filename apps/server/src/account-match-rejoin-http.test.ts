import type { ApiSidePayload } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { once } from "node:events";

import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import {
  AccountMatchStatisticsService,
  InMemoryAccountStatisticsStorage,
} from "./account-statistics";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { matchInterruptionPolicy } from "./match-interruption-policy";

const ORIGIN = "http://127.0.0.1:3100";
const PASSWORD = "Eine starke Rejoin-Passphrase 2026";
const SECOND_PASSWORD = "Eine starke zweite Rejoin-Passphrase 2026";

const REJOIN_CASES = [
  { isPublic: true, hostSide: "runner" },
  { isPublic: false, hostSide: "runner" },
  { isPublic: true, hostSide: "corp" },
  { isPublic: false, hostSide: "corp" },
] as const;

describe("account-bound active-match rejoin HTTP API", () => {
  it("authenticates optional local account-ready sockets without requiring local guest login",async()=>{
    const accountAuth=new AccountAuthService(new InMemoryAccountStorage(),{tokenSalt:"local-ready-auth",passwordKdf:TEST_ACCOUNT_PASSWORD_KDF});
    const account=await accountAuth.createAccountWithPassword({loginName:"localready",displayName:"Localready",password:PASSWORD});
    const service=new MultiplayerService(new InMemoryMatchStorage());
    const handle=createNetgridHttpServer(service,{deploymentConfig:loadDeploymentConfig({} as NodeJS.ProcessEnv),accountAuth});
    const base=await listen(handle);const wsUrl=base.replace("http:","ws:")+"/ws";
    const sockets:WebSocket[]=[];
    try{
      const connect=async(cookie?:string)=>{const socket=new WebSocket(wsUrl,{headers:{origin:ORIGIN,...(cookie?{cookie}:{})}});sockets.push(socket);await once(socket,"open");return socket;};
      const valid=await connect(`ng_account_session=${account.session.sessionToken}`);
      const received=once(valid,"message");valid.send(JSON.stringify({type:"account_ready",payload:{}}));
      const [raw]=await received;const ready=JSON.parse(raw.toString());expect(ready).toMatchObject({type:"account_ready",payload:{readyId:expect.any(String)}});
      expect(handle.realtime.actorReady(account.account.accountId,account.session.session.sessionId,ready.payload.readyId)).toBe(true);
      expect(handle.realtime.actorReady(account.account.accountId,"foreign-session",ready.payload.readyId)).toBe(false);
      for(const cookie of [undefined,"ng_account_session=invalid-token"]){
        const guest=await connect(cookie);const response=once(guest,"message");guest.send(JSON.stringify({type:"account_ready",payload:{}}));guest.send(JSON.stringify({type:"ping",payload:{clientTime:42}}));
        const [message]=await response;expect(JSON.parse(message.toString())).toMatchObject({type:"pong",payload:{clientTime:42}});
      }
      const closed=once(valid,"close");await accountAuth.sessions.revokeSessionByToken(account.session.sessionToken);await handle.realtime.closeInvalidAccountSockets();await closed;
      expect(handle.realtime.actorReady(account.account.accountId,account.session.session.sessionId,ready.payload.readyId)).toBe(false);
    }finally{for(const socket of sockets)socket.terminate();await handle.close();}
  });
  it("limits authenticated local starts and joins without displacing games or limiting anonymous guests",async()=>{
    const accountAuth=new AccountAuthService(new InMemoryAccountStorage(),{tokenSalt:"local-active-cap",passwordKdf:TEST_ACCOUNT_PASSWORD_KDF});
    const player=await accountAuth.createAccountWithPassword({loginName:"localcap",displayName:"Localcap",password:PASSWORD});
    const host=await accountAuth.createAccountWithPassword({loginName:"localhoster",displayName:"Localhoster",password:SECOND_PASSWORD});
    const accountStatistics=new AccountMatchStatisticsService();const service=new MultiplayerService(new InMemoryMatchStorage());
    let policy=matchInterruptionPolicy();service.configureMatchInterruptionPolicy(()=>policy);
    const handle=createNetgridHttpServer(service,{deploymentConfig:loadDeploymentConfig({} as NodeJS.ProcessEnv),accountAuth,accountStatistics});const base=await listen(handle);
    try{
      const request=(path:string,body:object,identity?:typeof player)=>fetch(base+"/api/"+path,{method:"POST",headers:{"content-type":"application/json",origin:ORIGIN,...(identity?{cookie:`ng_account_session=${identity.session.sessionToken}`,"x-netgrid-csrf":identity.session.csrfToken}:{})},body:JSON.stringify(body)});
      const cpu={hostSide:"runner",humanSide:"runner",playMode:"human_vs_ai",isPublic:false};
      const first=await request("matches",cpu,player);expect(first.status).toBe(201);const a=await first.json();
      const blocked=await request("matches",cpu,player);expect(blocked.status).toBe(409);expect(await blocked.json()).toMatchObject({error:{code:"match_active"}});
      const decks={runnerDeckSnapshotId:"standard_standard_runner_bit_denial_lock_1.1.0",corpDeckSnapshotId:"standard_standard_corp_cheap_bag_tricks_1.1.0"};
      const created=await request("matches",{hostSide:"corp",mode:"human_vs_human",isPublic:false,participantADecks:decks},host);expect(created.status).toBe(201);const lobby=await created.json();const joinToken=new URL(lobby.joinUrl).searchParams.get("joinToken");
      const denied=await request(`matches/${lobby.matchId}/join`,{token:joinToken,...decks},player);expect(denied.status).toBe(409);expect(await denied.json()).toMatchObject({error:{code:"match_active"}});
      policy=matchInterruptionPolicy({maxActiveMatchesPerAccount:2});
      const second=await request("matches",cpu,player);expect(second.status).toBe(201);const b=await second.json();
      const third=await request("matches",cpu,player);expect(third.status).toBe(409);
      expect((await service.loadForTest(a.matchId))!.match.status).toBe("active");expect((await service.loadForTest(b.matchId))!.match.status).toBe("active");
      policy=matchInterruptionPolicy({maxActiveMatchesPerAccount:3});
      const accepted=await request(`matches/${lobby.matchId}/join`,{token:joinToken,...decks},player);expect(accepted.status).toBe(200);
      expect((await accepted.json()).mode).toBe("human_vs_human");
      expect((await request("matches",cpu)).status).toBe(201); // guest without account cookie
      expect((await service.loadForTest(a.matchId))!.match.status).toBe("active");expect((await service.loadForTest(b.matchId))!.match.status).toBe("active");
    }finally{await handle.close();accountStatistics.close();}
  });
  it("releases only the departing lobby seat and lets its new owner resume", async () => {
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "lobby-replacement",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const createPlayer = (loginName: string) =>
      accountAuth.createAccountWithPassword({
        loginName,
        displayName: loginName,
        password: PASSWORD,
      });
    const host = await createPlayer("host");
    const first = await createPlayer("first");
    const next = await createPlayer("next");
    const accountStatistics = new AccountMatchStatisticsService();
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const handle = createNetgridHttpServer(service, {
      deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
      accountAuth,
      accountStatistics,
    });
    const baseUrl = await listen(handle);
    try {
      const headers = (player: typeof host) => ({
        "content-type": "application/json",
        origin: ORIGIN,
        cookie: `ng_account_session=${player.session.sessionToken}`,
        "x-netgrid-csrf": player.session.csrfToken,
      });
      const post = (path: string, player: typeof host, body: object) =>
        fetch(`${baseUrl}/api/${path}`, {
          method: "POST",
          headers: headers(player),
          body: JSON.stringify(body),
        });
      const decks = {
        runnerDeckSnapshotId: "standard_standard_runner_bit_denial_lock_1.1.0",
        corpDeckSnapshotId: "standard_standard_corp_cheap_bag_tricks_1.1.0",
      };
      const created = await post("matches", host, {
        hostSide: "corp",
        mode: "human_vs_human",
        isPublic: false,
        participantADecks: decks,
        countdownSeconds: 3,
      });
      expect(created.status).toBe(201);
      const { matchId, joinUrl, hostSessionToken } = await created.json();
      const active = async (player: typeof host) =>
        (
          await fetch(`${baseUrl}/api/account/active-matches`, {
            headers: headers(player),
          })
        ).json();
      const resume = (player: typeof host) =>
        post(`account/matches/${matchId}/rejoin`, player, {});
      const waiting = await active(host);
      expect(waiting).toMatchObject({
        matches: [{ matchId, status: "pending", isPublic: false, waitingForJoiner: true }],
      });
      expect(JSON.stringify(waiting)).not.toMatch(
        /token|deck|session|seed|joinUrl|chatMessages/i,
      );
      expect(await active(first)).toMatchObject({ matches: [] });
      expect((await resume(first)).status).toBe(404);
      const restoredHost = await (await resume(host)).json();
      expect(restoredHost).toMatchObject({
        matchId,
        side: "corp",
        matchStatus: "pending",
        lobby: { hostReady: false },
      });
      expect(restoredHost.playerView).toBeUndefined();
      expect(restoredHost.sessionToken).not.toBe(hostSessionToken);
      const join = async (player: typeof host) => {
        const response = await post(`matches/${matchId}/join`, player, {
          token: new URL(joinUrl).searchParams.get("joinToken"),
          ...decks,
        });
        expect(response.status).toBe(200);
        const joined = await response.json();
        expect(joined.matchStatus).toBe("ready_check");
        return { side: joined.side, sessionToken: joined.sessionToken };
      };
      const leave = (player: typeof host, seat: object) =>
        post(`matches/${matchId}/leave`, player, seat);
      const hostSeat = {
        side: "corp" as const,
        sessionToken: restoredHost.sessionToken,
      };
      const firstSeat = await join(first);
      expect((await active(host)).matches[0]).not.toHaveProperty("waitingForJoiner");
      expect((await active(first)).matches[0]).not.toHaveProperty("waitingForJoiner");
      expect((await leave(host, hostSeat)).status).toBe(409);
      expect(await accountStatistics.bindingsForMatch(matchId)).toHaveLength(2);
      expect((await leave(first, firstSeat)).status).toBe(200);
      expect(await accountStatistics.bindingsForMatch(matchId)).toMatchObject([
        { participantSlot: "player_a", accountId: host.account.accountId },
      ]);
      expect(
        (await service.loadForTest(matchId))?.match.participantIdentities,
      ).toEqual({ player_a: "account" });

      expect(await active(first)).toMatchObject({ matches: [] });
      expect(await active(host)).toMatchObject({
        matches: [{ matchId, status: "pending", waitingForJoiner: true }],
      });
      const originalSeat = await join(next);
      expect((await resume(first)).status).toBe(404);
      expect(await active(next)).toMatchObject({
        matches: [{ matchId, status: "ready_check" }],
      });
      const nextSeat = await (await resume(next)).json();
      expect(nextSeat).toMatchObject({
        matchId,
        side: "runner",
        matchStatus: "ready_check",
        lobby: { joinerReady: false },
      });
      expect(nextSeat.sessionToken).not.toBe(originalSeat.sessionToken);
      expect((await leave(first, firstSeat)).status).toBe(409);
      for (const seat of [
        hostSeat,
        { side: nextSeat.side, sessionToken: nextSeat.sessionToken },
      ]) {
        const ready = await service.setLobbyReady({
          matchId,
          ...seat,
          ready: true,
        });
        expect(ready.ok).toBe(true);
      }
      expect(await active(host)).toMatchObject({
        matches: [{ matchId, status: "countdown" }],
      });
      const countdown = await (await resume(host)).json();
      expect(countdown).toMatchObject({
        matchStatus: "countdown",
        lobby: {
          hostReady: true,
          joinerReady: true,
          countdownEndsAt: expect.any(String),
        },
      });
      now += 4000;
      expect((await service.activateLobbyCountdown(matchId)).ok).toBe(true);
      expect(
        (
          await leave(next, {
            side: nextSeat.side,
            sessionToken: nextSeat.sessionToken,
          })
        ).status,
      ).toBe(409);
      expect(await active(first)).toMatchObject({ matches: [] });
      for (const player of [host, next])
        expect(await active(player)).toMatchObject({ matches: [{ matchId }] });
      expect((await resume(first)).status).toBe(404);
      const resumed = await resume(next);
      expect(resumed.status).toBe(200);
      const runner = await resumed.json();
      expect(runner).toMatchObject({ matchId, side: "runner" });
      expect((await service.forfeitMatch({
        matchId,
        side: "runner",
        sessionToken: runner.sessionToken,
      })).ok).toBe(true);
      // The former lobby guest cannot use the replacement's finished game.
      const replay = (player: typeof host, suffix = "") =>
        fetch(`${baseUrl}/api/replays/${matchId}${suffix}`, {
          headers: headers(player),
        });
      for (const player of [host, next]) {
        expect(await (await replay(player)).json()).toMatchObject({ matchId, openHands: true });
        expect((await replay(player, "/gamebook")).status).toBe(200);
      }
      expect((await replay(first, "?participantAccount=true")).status).toBe(404);
      expect((await replay(first, "/gamebook")).status).toBe(404);
    } finally {
      await handle.close();
    }
  });

  it("keeps a conflicting account out of a previously bound seat and protects a guest replacement", async () => {
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "lobby-seat",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    const first = await accountAuth.createAccountWithPassword({
      loginName: "first",
      displayName: "First",
      password: PASSWORD,
    });
    const second = await accountAuth.createAccountWithPassword({
      loginName: "second",
      displayName: "Second",
      password: SECOND_PASSWORD,
    });
    const accountStatistics = new AccountMatchStatisticsService();
    const service = new MultiplayerService(new InMemoryMatchStorage());
    const handle = createNetgridHttpServer(service, {
      deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
      accountAuth,
      accountStatistics,
    });
    const baseUrl = await listen(handle);
    try {
      const match = await service.createMatch({
        hostSide: "runner",
        mode: "human_vs_human",
        identityKind: "account",
        isPublic: false,
      });
      const { matchId } = match;
      await accountStatistics.bindAuthenticatedParticipant({
        matchId,
        participantSlot: "player_b",
        accountId: first.account.accountId,
        bindingSource: "authenticated_join",
      });
      const join = (cookie: string) =>
        fetch(`${baseUrl}/api/matches/${matchId}/join`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: ORIGIN,
            cookie,
          },
          body: JSON.stringify({
            token: new URL(match.joinUrl!).searchParams.get("joinToken"),
            displayName: "Guest",
          }),
        });
      const conflict = await join(
        `ng_account_session=${second.session.sessionToken}`,
      );
      expect(conflict.status).toBe(403);
      expect(await conflict.json()).toMatchObject({
        error: { code: "side_taken" },
      });
      expect((await service.loadForTest(matchId))?.sessions).toHaveLength(1);
      expect((await join("")).status).toBe(200);
      const bindings = await accountStatistics.bindingsForAccount(
        first.account.accountId,
      );
      expect(await service.listAccountActiveMatches(bindings)).toEqual([]);
      // An older host binding still grants access to the host's own seat.
      expect(
        await service.listAccountActiveMatches([
          ...bindings,
          { matchId, participantSlot: "player_a" },
        ]),
      ).toMatchObject([{ matchId, isPublic: false }]);
      expect(
        await service.rejoinBoundAccountMatch(matchId, async () => "player_b"),
      ).toMatchObject({
        error: { code: "not_found" },
      });
    } finally {
      await handle.close();
    }
  });

  it.each(REJOIN_CASES)("rejoins $hostSide ($isPublic)", async (fixture) => {
    const { isPublic, hostSide } = fixture;
    const accountAuth = new AccountAuthService(new InMemoryAccountStorage(), {
      tokenSalt: "account-rejoin-http",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    });
    await accountAuth.bootstrapAdmin({
      loginName: "admin",
      displayName: "Admin",
      password: PASSWORD,
    });
    const accountStatistics = new AccountMatchStatisticsService(
      new InMemoryAccountStatisticsStorage(),
    );
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage(), {
        tokenSalt: "account-rejoin-http-match",
      }),
      {
        deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
        accountAuth,
        accountStatistics,
      },
    );
    const baseUrl = await listen(handle);
    try {
      const signedIn = await fetch(`${baseUrl}/api/account/login`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({ loginName: "admin", password: PASSWORD }),
      });
      expect(signedIn.status).toBe(200);
      const auth = (await signedIn.json()) as {
        csrfToken: string;
        account: { loginName: string };
      };
      expect(auth.account.loginName).toBe("admin");
      const cookie =
        (signedIn.headers.get("set-cookie") ?? "").split(";", 1)[0] ?? "";
      const createdResponse = await fetch(`${baseUrl}/api/matches`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
          cookie,
        },
        body: JSON.stringify({
          hostSide,
          playMode: "human_vs_ai",
          humanSide: hostSide,
          seed: "account-rejoin-http",
          isPublic,
        }),
      });
      const created = (await createdResponse.json()) as {
        matchId: string;
        hostSide: "runner" | "corp";
        hostSessionToken: string;
        hostReconnectToken: string;
      };
      expect(createdResponse.status).toBe(201);
      expect(created.hostSide).toBe(hostSide);

      const unauthenticatedActiveMatches = await fetch(
        `${baseUrl}/api/account/active-matches`,
      );
      expect(unauthenticatedActiveMatches.status).toBe(401);

      const ownActiveMatches = await fetch(
        `${baseUrl}/api/account/active-matches`,
        { headers: { cookie } },
      );
      expect(ownActiveMatches.status).toBe(200);
      expect(ownActiveMatches.headers.get("cache-control")).toContain(
        "no-store",
      );
      const personal = await ownActiveMatches.json();
      expect(personal).toMatchObject({
        matches: [{ matchId: created.matchId, status: "active", isPublic }],
      });
      expect(JSON.stringify(personal)).not.toMatch(
        /token|deck|playerView|session|seed|cardInstances/i,
      );
      const publicList = await fetch(`${baseUrl}/api/public/matches`);
      expect(await publicList.json()).toMatchObject({
        matches: isPublic ? [{ matchId: created.matchId }] : [],
      });

      const unauthenticated = await fetch(
        `${baseUrl}/api/account/matches/${encodeURIComponent(created.matchId)}/rejoin`,
        { method: "POST", headers: { origin: ORIGIN } },
      );
      expect(unauthenticated.status).toBe(401);

      const missingCsrf = await fetch(
        `${baseUrl}/api/account/matches/${encodeURIComponent(created.matchId)}/rejoin`,
        { method: "POST", headers: { origin: ORIGIN, cookie } },
      );
      expect(missingCsrf.status).toBe(403);

      const invited = await fetch(`${baseUrl}/api/account/admin/invites`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
          cookie,
          "x-netgrid-csrf": auth.csrfToken,
        },
        body: JSON.stringify({}),
      });
      const invite = (await invited.json()) as { inviteToken: string };
      const accepted = await fetch(
        `${baseUrl}/api/account/invites/${encodeURIComponent(invite.inviteToken)}/accept`,
        {
          method: "POST",
          headers: { "content-type": "application/json", origin: ORIGIN },
          body: JSON.stringify({
            loginName: "anderer-spieler",
            displayName: "Anderer",
            password: SECOND_PASSWORD,
          }),
        },
      );
      const secondAuth = (await accepted.json()) as { csrfToken: string };
      const secondCookie =
        (accepted.headers.get("set-cookie") ?? "").split(";", 1)[0] ?? "";
      const foreign = await fetch(
        `${baseUrl}/api/account/matches/${encodeURIComponent(created.matchId)}/rejoin`,
        {
          method: "POST",
          headers: {
            origin: ORIGIN,
            cookie: secondCookie,
            "x-netgrid-csrf": secondAuth.csrfToken,
          },
        },
      );
      expect(foreign.status).toBe(404);
      const foreignActiveMatches = await fetch(
        `${baseUrl}/api/account/active-matches`,
        { headers: { cookie: secondCookie } },
      );
      await expect(foreignActiveMatches.json()).resolves.toEqual(
        expect.objectContaining({ matches: [] }),
      );

      const rejoinResponse = await fetch(
        `${baseUrl}/api/account/matches/${encodeURIComponent(created.matchId)}/rejoin`,
        {
          method: "POST",
          headers: {
            origin: ORIGIN,
            cookie,
            "x-netgrid-csrf": auth.csrfToken,
          },
        },
      );
      const rejoined = (await rejoinResponse.json()) as ApiSidePayload & {
        sessionToken: string;
        reconnectToken: string;
      };
      expect(rejoinResponse.status).toBe(200);
      expect(rejoined.matchId).toBe(created.matchId);
      expect(rejoined.matchStatus).toBe("active");
      expect(rejoined.isPublic).toBe(isPublic);
      expect(rejoined.side).toBe(hostSide);
      expect(rejoined.playerView.side).toBe(hostSide);
      expect(rejoined.opponentStatus.side).toBe(
        hostSide === "corp" ? "runner" : "corp",
      );
      expect(rejoined.playerView.own.gripOrHq.length).toBeGreaterThan(0);
      expect(rejoined.playerView.own.gripOrHq.every((card) => card.known)).toBe(
        true,
      );
      expect(Object.hasOwn(rejoined.playerView.opponent, "gripOrHq")).toBe(
        false,
      );
      // Do not include either credential in assertion failures.
      expect(
        Boolean(rejoined.sessionToken) &&
          rejoined.sessionToken !== created.hostSessionToken,
      ).toBe(true);
      expect(
        Boolean(rejoined.reconnectToken) &&
          rejoined.reconnectToken !== created.hostReconnectToken,
      ).toBe(true);

      const staleReconnect = await fetch(
        `${baseUrl}/api/matches/${encodeURIComponent(created.matchId)}/reconnect`,
        {
          method: "POST",
          headers: { "content-type": "application/json", origin: ORIGIN },
          body: JSON.stringify({
            side: created.hostSide,
            sessionToken: created.hostSessionToken,
            reconnectToken: created.hostReconnectToken,
          }),
        },
      );
      expect(staleReconnect.status).toBe(403);

      const forfeited = await fetch(
        `${baseUrl}/api/matches/${encodeURIComponent(created.matchId)}/forfeit`,
        {
          method: "POST",
          headers: { "content-type": "application/json", origin: ORIGIN },
          body: JSON.stringify({
            side: rejoined.side,
            sessionToken: rejoined.sessionToken,
          }),
        },
      );
      expect(forfeited.status).toBe(200);
      const terminal = await fetch(
        `${baseUrl}/api/account/matches/${encodeURIComponent(created.matchId)}/rejoin`,
        {
          method: "POST",
          headers: {
            origin: ORIGIN,
            cookie,
            "x-netgrid-csrf": auth.csrfToken,
          },
        },
      );
      expect(terminal.status).toBe(404);
      const terminalActiveMatches = await fetch(
        `${baseUrl}/api/account/active-matches`,
        { headers: { cookie } },
      );
      await expect(terminalActiveMatches.json()).resolves.toEqual(
        expect.objectContaining({ matches: [] }),
      );
    } finally {
      await handle.close();
    }
  });
});

async function listen(
  handle: ReturnType<typeof createNetgridHttpServer>,
): Promise<string> {
  await handle.accountStatisticsReady;
  await new Promise<void>((resolve) =>
    handle.server.listen(0, "127.0.0.1", resolve),
  );
  const address = handle.server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing server address");
  return `http://127.0.0.1:${address.port}`;
}
