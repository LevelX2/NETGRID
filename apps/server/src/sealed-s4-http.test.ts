import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { listSealedCardFacts } from "@netgrid/catalog";
import {
  DEFAULT_SEALED_RECIPE,
  type DeckCardEntry,
  type SealedPvpProposalView,
  type SealedSessionView,
} from "@netgrid/decks";
import { hashState, replayEvents } from "@netgrid/engine";
import type { ApiSidePayload, Side } from "@netgrid/shared";
import { AccountAuthService, TEST_ACCOUNT_PASSWORD_KDF } from "./account-password";
import { SqliteAccountStorage } from "./account-session";
import {
  AccountMatchStatisticsService,
  SqliteAccountStatisticsStorage,
} from "./account-statistics";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { matchInterruptionPolicy } from "./match-interruption-policy";
import { MultiplayerService } from "./multiplayer";
import { SealedSessionService } from "./sealed-sessions";
import { SqliteMatchStorage } from "./storage-sqlite";

const origin = "http://127.0.0.1:3100";
const password = "Synthetic S4 isolated match passphrase 2026";
const recipe = {
  ...DEFAULT_SEALED_RECIPE,
  sides: "fixed" as const,
  boosters: [{ setId: "originalset-v1" as const, revision: "v1" as const, count: 16 }],
};
const facts = new Map(listSealedCardFacts().map((card) => [card.cardId, card]));

function ownDeck(view: SealedSessionView, side: Side): DeckCardEntry[] {
  const available = view.possession.flatMap(({ cardId, quantity }) =>
    facts.get(cardId)?.side === side ? Array.from({ length: quantity }, () => cardId) : [],
  );
  let ids = available.slice(0, 45);
  if (side === "corp") {
    const sums = new Map<number, number[]>([[0, []]]);
    for (const id of available) {
      const card = facts.get(id)!;
      if (card.type !== "agenda") continue;
      for (const [sum, selected] of [...sums]) {
        const points = sum + card.agendaPoints!;
        if (points <= 18 && !sums.has(points)) sums.set(points, [...selected, id]);
      }
    }
    const agendas = sums.get(18);
    if (!agendas) throw new Error("Dealt pool cannot register this fixed Corp deck");
    ids = [...agendas, ...available.filter((id) => facts.get(id)?.type !== "agenda").slice(0, 45 - agendas.length)];
  }
  expect(ids).toHaveLength(45);
  const counts = new Map<number, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].sort(([a],[b]) => a-b).map(([cardId,quantity]) => ({cardId,quantity}));
}

type Credentials = { cookie: string; csrfToken: string; accountId: string };
type PrivateStart = ApiSidePayload & { sessionToken: string; reconnectToken: string };
type Wire = { type: string; payload: Record<string, unknown> };

async function fixture(maxTotal=5) {
  const dir = mkdtempSync(join(tmpdir(), "netgrid-sealed-s4-http-"));
  const dbPath = join(dir, "accounts.sqlite");
  const backups = join(dir, "backups");
  const openAuth=()=>new AccountAuthService(new SqliteAccountStorage({ dbPath, backupDir: backups }), {
    tokenSalt:"sealed-s4-test-account",passwordKdf:TEST_ACCOUNT_PASSWORD_KDF,
  });
  const initialAuth=openAuth();
  const a = await initialAuth.bootstrapAdmin({loginName:"s4owner",displayName:"S4Owner",password});
  const b = await initialAuth.createAccountWithPassword({loginName:"s4guest",displayName:"S4Guest",password});
  const outsider = await initialAuth.createAccountWithPassword({loginName:"s4outside",displayName:"S4Outside",password});
  let nowMs=Date.now();
  const matchDbPath=join(dir,"matches.sqlite");
  async function start(accountAuth:AccountAuthService){
    const sealed = new SealedSessionService({dbPath,backupDir:backups,nowMs:()=>nowMs});
    const statistics = new AccountMatchStatisticsService(new SqliteAccountStatisticsStorage({dbPath,backupDir:backups}));
    const storage = new SqliteMatchStorage({dbPath:matchDbPath,backupDir:backups});
    const service = new MultiplayerService(storage,{tokenSalt:"sealed-s4-test-match",now:()=>new Date(nowMs).toISOString()});
    service.configureMatchInterruptionPolicy(() => matchInterruptionPolicy({maxStoredHumanMatchesPerHost:maxTotal}));
    const handle = createNetgridHttpServer(service,{
      deploymentConfig:loadDeploymentConfig({} as NodeJS.ProcessEnv),
      accountAuth,accountStatistics:statistics,sealedSessions:sealed,
    });
    handle.server.listen(0,"127.0.0.1");
    await once(handle.server,"listening");
    await handle.accountStatisticsReady;
    const address=handle.server.address();
    if (!address || typeof address === "string") throw new Error("missing test port");
    return {sealed,statistics,storage,service,handle,base:"http://127.0.0.1:"+address.port};
  }
  let runtime=await start(initialAuth);
  let stopped=false;
  async function login(loginName:string,accountId:string):Promise<Credentials>{
    const response=await fetch(runtime.base+"/api/account/login",{
      method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({loginName,password}),
    });
    expect(response.status).toBe(200);
    const auth=await response.json() as {csrfToken:string};
    return {accountId,cookie:response.headers.get("set-cookie")!.split(";")[0]!,csrfToken:auth.csrfToken};
  }
  const owner=await login("s4owner",a.account.accountId);
  const guest=await login("s4guest",b.account.accountId);
  const other=await login("s4outside",outsider.account.accountId);
  const sockets:WebSocket[]=[];
  async function call(actor:Credentials,path:string,body?:object) {
    return fetch(runtime.base+path,{
      headers:{origin,"content-type":"application/json",cookie:actor.cookie,"x-netgrid-csrf":actor.csrfToken},
      ...(body===undefined?{}:{method:"POST",body:JSON.stringify(body)}),
    });
  }
  async function json<T>(response:Response,status:number):Promise<T>{
    const body=await response.json();
    // Error codes are enough for diagnostics. Never print tokens or whole views.
    expect(response.status,String(body?.error?.code??"")).toBe(status);
    return body as T;
  }
  async function sessionCount(){
    const db=new DatabaseSync(dbPath,{readOnly:true});
    try {return (db.prepare("SELECT count(*) AS n FROM sealed_sessions").get() as {n:number}).n;} finally {db.close();}
  }
  async function ready(actor:Credentials){
    const socket=new WebSocket(runtime.base.replace("http:","ws:")+"/ws",{headers:{origin,cookie:actor.cookie}});
    sockets.push(socket);
    const inbox:Wire[]=[];
    const waiting=new Set<()=>void>();
    let pingCount=0,probeCount=0;
    socket.on("ping",()=>{pingCount++;}); // ws replies with the protocol pong automatically.
    socket.on("message",raw=>{
      const msg=JSON.parse(raw.toString()) as Wire;
      if(msg.type==="account_resume_probe"){
        probeCount++;
        socket.send(JSON.stringify({type:"account_resume_probe_ack",payload:{nonce:msg.payload.nonce,matchId:msg.payload.matchId}}));
      }
      inbox.push(msg);
      for(const check of waiting)check();
    });
    function receive(type:string):Promise<Wire>{
      return new Promise((resolve,reject)=>{
        const check=()=>{
          const index=inbox.findIndex(m=>m.type===type);
          if(index>=0){clearTimeout(timer);waiting.delete(check);resolve(inbox.splice(index,1)[0]!);return;}
          if(type==="action_receipt"||type==="state_update"||type==="match_joined"){
            const errorIndex=inbox.findIndex(m=>m.type==="error");
            if(errorIndex>=0){
              const error=inbox.splice(errorIndex,1)[0]!;
              clearTimeout(timer);waiting.delete(check);
              reject(new Error("WS "+String(error.payload.code)+" ("+String(error.payload.diagnosticCode??"")+")"));
            }
          }
        };
        const timer=setTimeout(()=>{waiting.delete(check);reject(new Error("Missing WS "+type+"; received "+inbox.map(m=>m.type).join(",")));},5000);
        waiting.add(check);check();
      });
    }
    await once(socket,"open");
    socket.send(JSON.stringify({type:"account_ready",payload:{}}));
    const reply=await receive("account_ready");
    const readyId=reply.payload.readyId;
    expect(typeof readyId).toBe("string");
    return {socket,receive,drain:(type:string)=>{for(let i=inbox.length-1;i>=0;i--)if(inbox[i]!.type===type)inbox.splice(i,1);},readyId:readyId as string,probes:()=>({pingCount,probeCount})};
  }
  async function stop(){
    if(stopped)return;
    stopped=true;
    for(const socket of sockets.splice(0))socket.terminate();
    await runtime.handle.close();
  }
  return {
    owner,guest,other,call,json,ready,sessionCount,dbPath,matchDbPath,backups,
    get storage(){return runtime.storage;},
    get service(){return runtime.service;},
    get sealed(){return runtime.sealed;},
    get statistics(){return runtime.statistics;},
    now:()=>nowMs,advance:(ms:number)=>{nowMs+=ms;},
    restart:async()=>{await stop();runtime=await start(openAuth());stopped=false;},
    close:async()=>{await stop();rmSync(dir,{recursive:true,force:true});},
  };
}
type Fixture=Awaited<ReturnType<typeof fixture>>;

const timedSettings = {
  timing: "sync", initialMinutes: 30, deckChange: false, matchFormat: "rules_match",
  play: {
    traceRulesProfile: "modern_open",
    playerClock: {mode:"player_clock",startingTimeMs:300_000,gracePeriodMs:10_000,graceReset:"player_change"},
  },
} as const;
async function propose(f:Fixture,id:string,buildSettings?:typeof timedSettings){
  return (await f.json<{proposal:SealedPvpProposalView}>(
    await f.call(f.owner,"/api/account/sealed/proposals",{requestId:id,recipe,initialSide:"corp",buildSettings}),201,
  )).proposal;
}
async function accept(f:Fixture,proposal:SealedPvpProposalView){
  return f.call(f.guest,"/api/account/sealed/proposals/"+proposal.invitationCode+"/accept",{recipe,initialSide:"corp",buildSettings:proposal.buildSettings});
}
async function register(f:Fixture,actor:Credentials,initial:SealedSessionView,name:string){
  const path="/api/account/sealed/"+initial.sessionId;
  const drafted=(await f.json<{session:SealedSessionView}>(await f.call(actor,path+"/drafts",{
    draft:{name,side:initial.initialSide,cards:ownDeck(initial,initial.initialSide)},
  }),201)).session;
  const draft=drafted.drafts[0]!;
  expect(draft.deck.validationStatus).toBe("valid");
  return (await f.json<{session:SealedSessionView}>(await f.call(actor,path+"/register",{
    draftId:draft.draftId,expectedVersion:draft.version,
  }),200)).session;
}
function startBody(view:SealedSessionView,readyId:string){
  return {
    acquisitionMode:"sealed",sealedSessionId:view.sessionId,playMode:"human_vs_human",
    hostSide:view.initialSide,readyId,isPublic:false,
    settings:{matchFormat:"rules_match",rulesFormatId:"unlimited",cardPool:view.matchCardPool,...timedSettings.play},
  };
}

describe("S4 native authenticated Sealed encounters",()=>{
  it("allocates only on peer consent, keeps own pools private, and starts one registered fixed-side game through joint ready sockets",async()=>{
    const f=await fixture();
    let phase="preview";
    try {
      const preview=await f.json<{feasibility:{status:string}}>(await f.call(f.owner,"/api/account/sealed/preview",{recipe}),200);
      expect(preview.feasibility.status).not.toBe("impossible");
      expect(await f.sessionCount()).toBe(0);
      phase="proposal";
      const proposal=await propose(f,"s4-native-pvp",timedSettings);
      expect(proposal.role).toBe("owner");
      expect(proposal.status).toBe("proposed");
      expect(typeof proposal.invitationCode).toBe("string");
      const peek=(await f.json<{proposal:SealedPvpProposalView}>(await f.call(f.guest,
        "/api/account/sealed/proposals/"+proposal.invitationCode),200)).proposal;
      expect(peek.role).toBe("invitee");
      expect(peek.recipe).toEqual(proposal.recipe);
      expect(peek.buildSettings?.play).toEqual(timedSettings.play);
      expect(Object.hasOwn(peek,"possession")).toBe(false);
      expect(Object.hasOwn(peek,"poolId")).toBe(false);
      expect(await f.sessionCount()).toBe(0);
      expect((await f.call(f.owner,"/api/account/sealed/proposals/"+proposal.invitationCode+"/accept",{recipe,initialSide:"corp"})).status).toBeGreaterThanOrEqual(400);
      expect((await f.call(f.guest,"/api/account/sealed/proposals/"+proposal.invitationCode+"/accept",{recipe,initialSide:"runner"})).status).toBeGreaterThanOrEqual(400);
      expect(await f.sessionCount()).toBe(0);
      phase="accept";
      let guest=(await f.json<{session:SealedSessionView}>(await accept(f,proposal),201)).session;
      const path="/api/account/sealed/"+guest.sessionId;
      const ownerWs=await f.ready(f.owner),guestWs=await f.ready(f.guest);
      expect(guest.build?.poolVisible).toBe(false);
      expect((await f.call(f.owner,path+"/build",{action:"begin",readyId:ownerWs.readyId})).status).toBe(202);
      guest=(await f.json<{session:SealedSessionView}>(await f.call(f.guest,path+"/build",{action:"begin",readyId:guestWs.readyId}),200)).session;
      let owner=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,path),200)).session;
      expect(await f.sessionCount()).toBe(1);
      expect(owner.sessionId).toBe(guest.sessionId);
      expect(owner.initialSide).toBe("corp");
      expect(guest.initialSide).toBe("runner");
      expect(owner.participant).not.toBe(guest.participant);
      expect(owner.poolId===guest.poolId).toBe(false);
      expect(owner.expiresAt).toBe(guest.expiresAt);
      expect(JSON.stringify(owner).includes(guest.poolId)).toBe(false);
      expect(JSON.stringify(guest).includes(owner.poolId)).toBe(false);
      expect((await f.call(f.other,path)).status).toBeGreaterThanOrEqual(400);
      expect((await f.call(f.other,"/api/account/sealed/proposals/"+proposal.invitationCode)).status).toBeGreaterThanOrEqual(400);
      phase="register owner";
      owner=await register(f,f.owner,owner,"Owner-Private-List");
      expect(owner.build?.ownReady).toBe(true);
      expect(owner.registrations).toHaveLength(1);
      guest=(await f.json<{session:SealedSessionView}>(await f.call(f.guest,path),200)).session;
      expect(guest.drafts).toHaveLength(0);
      expect(guest.registrations).toHaveLength(0);
      expect(JSON.stringify(guest).includes("Owner-Private-List")).toBe(false);
      phase="register guest";
      guest=await register(f,f.guest,guest,"Guest-Private-List");
      expect(guest.status).toBe("registered");
      owner=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,path),200)).session;
      expect(owner.status).toBe("registered");
      expect(owner.opponentReady).toBe(true);
      expect(JSON.stringify(owner).includes("Guest-Private-List")).toBe(false);
      phase="overview ready";
      expect(await f.storage.list()).toHaveLength(0);
      expect((await f.call(f.owner,"/api/matches",startBody(owner,guestWs.readyId))).status).toBe(409);
      phase="first consent";
      const first=await f.json<{awaitingPeer:boolean}>(await f.call(f.owner,"/api/matches",startBody(owner,ownerWs.readyId)),202);
      expect(first.awaitingPeer).toBe(true);
      expect(await f.storage.list()).toHaveLength(0);
      phase="second consent";
      const second=await f.json<PrivateStart>(await f.call(f.guest,"/api/matches",startBody(guest,guestWs.readyId)),201);
      phase="peer delivery";
      const delivered=(await ownerWs.receive("account_match_resumed")).payload as unknown as PrivateStart;
      expect(ownerWs.probes().probeCount).toBeGreaterThan(0);
      expect(ownerWs.probes().pingCount).toBeGreaterThan(0);
      expect(guestWs.probes().probeCount).toBeGreaterThan(0);
      expect(guestWs.probes().pingCount).toBeGreaterThan(0);
      expect(second.matchId).toBe(delivered.matchId);
      expect(second.side).toBe("runner");
      expect(delivered.side).toBe("corp");
      expect(second.matchStatus).toBe("active");
      expect(delivered.matchStatus).toBe("active");
      const players=[{response:delivered,peer:second,socket:ownerWs},{response:second,peer:delivered,socket:guestWs}];
      for(const {response,peer} of players){
        expect(response.playerView.side).toBe(response.side);
        expect(response.playerView.own.gripOrHq.every(c=>c.known)).toBe(true);
        expect(Object.hasOwn(response.playerView.opponent,"gripOrHq")).toBe(false);
        expect(Boolean(response.sessionToken)&&response.sessionToken!==peer.sessionToken).toBe(true);
        expect(Boolean(response.reconnectToken)&&response.reconnectToken!==peer.reconnectToken).toBe(true);
        expect(JSON.stringify(response).includes(peer.sessionToken)).toBe(false);
        expect(JSON.stringify(response).includes(peer.reconnectToken)).toBe(false);
      }
      const initial=(await f.storage.load(second.matchId))!;
      expect(delivered.matchVersion).toBe(initial.match.matchVersion);
      expect(second.matchVersion).toBe(initial.match.matchVersion);
      expect(initial.privateSealedSolo?.pvp).toBe(true);
      expect(initial.privateSealedSolo?.sessionId).toBe(owner.sessionId);
      expect(await f.storage.list()).toHaveLength(1);
      expect(await f.statistics.bindingsForMatch(second.matchId)).toEqual(expect.arrayContaining([
        expect.objectContaining({accountId:f.owner.accountId,participantSlot:"player_a"}),
        expect.objectContaining({accountId:f.guest.accountId,participantSlot:"player_b"}),
      ]));
      const repeated=await f.call(f.guest,"/api/matches",startBody(guest,guestWs.readyId));
      expect(repeated.status).toBe(409);
      const repeatBody=await repeated.json();
      expect(repeatBody.matchId).toBe(second.matchId);
      expect(await f.storage.list()).toHaveLength(1);

      // Real play socket attachment and native mulligan receipt, sourced from
      // the actual authorized view rather than a guessed action or card ID.
      phase="play socket join";
      for(const {response,socket} of players){
        socket.socket.send(JSON.stringify({type:"join_match",payload:{
          matchId:response.matchId,side:response.side,sessionToken:response.sessionToken,
        }}));
        await socket.receive("match_joined");
      }
      phase="native opening action";
      const current=(await f.storage.load(second.matchId))!;
      const actor=players.find(p=>p.response.side===current.gameState.activeSide)!;
      actor.socket.drain("state_update");
      const update=actor.socket.receive("state_update");
      actor.socket.socket.send(JSON.stringify({type:"request_state_update",payload:{}}));
      const latest=(await update).payload as unknown as ApiSidePayload;
      expect(latest.side).toBe(actor.response.side);
      const choice=latest.playerView.pendingChoice!;
      expect(choice.source).toBe("setup.mulligan");
      const offered=latest.playerView.legalActions.find(a=>a.type==="resolve_choice")!;
      const keep=choice.options.find(o=>o.presentation==="keep")!;
      expect(Boolean(offered)&&Boolean(keep)).toBe(true);
      expect(typeof offered.actionId).toBe("number");
      expect(typeof choice.choiceId).toBe("number");
      expect(typeof keep.id).toBe("number");
      actor.socket.socket.send(JSON.stringify({type:"submit_action",payload:{
        matchId:second.matchId,side:actor.response.side,
        actionId:offered.actionId,clientKnownMatchVersion:latest.matchVersion,
        clientKnownStateVersion:latest.playerView.stateVersion,idempotencyKey:"s4-native-keep",
        selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[keep.id]},
      }}));
      await actor.socket.receive("action_receipt");
      const after=(await f.storage.load(second.matchId))!;
      expect(after.gameState.stateVersion).toBeGreaterThan(initial.gameState.stateVersion);
      const replay=replayEvents(initial.gameState,after.gameState.eventLog.filter(e=>e.stateVersionAfter>initial.gameState.stateVersion));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after.gameState));

      phase="joint conscious pause";
      f.advance(1234);
      const beforePause=(await f.storage.load(second.matchId))!;
      const pausePath="/api/matches/"+second.matchId+"/pause";
      await f.json(await f.call(f.owner,pausePath,{
        side:delivered.side,sessionToken:delivered.sessionToken,
        knownMatchVersion:beforePause.match.matchVersion,action:"request",
      }),200);
      const requested=(await f.storage.load(second.matchId))!;
      expect(requested.match.matchInterruption).toBeUndefined();
      expect(requested.match.matchPauseRequest?.durationMs).toBe(100*86400000);
      expect(f.sealed.encounters.load(owner.sessionId,f.now())?.state).toBe("active");
      await f.json(await f.call(f.guest,pausePath,{
        side:second.side,sessionToken:second.sessionToken,
        knownMatchVersion:requested.match.matchVersion,action:"accept",
        requestId:requested.match.matchPauseRequest!.requestId,
      }),200);
      const paused=(await f.storage.load(second.matchId))!;
      const deadline=f.now()+100*86400000;
      expect(paused.match.matchPauseRequest).toBeUndefined();
      expect(paused.match.matchInterruption).toMatchObject({
        reason:"agreed_pause",storage:"saved",clockFrozen:true,resumeDeadline:new Date(deadline).toISOString(),
      });
      expect(paused.match.playerClock?.mode).toBe("player_clock");
      expect(hashState(paused.gameState)).toBe(hashState(beforePause.gameState));
      expect(paused.privateSealedSolo).toEqual(initial.privateSealedSolo);
      expect(f.sealed.encounters.load(owner.sessionId,f.now())).toMatchObject({
        encounterId:owner.sessionId,matchId:second.matchId,state:"saved",expiresAtMs:deadline,
      });
      const reopening=new SqliteMatchStorage({dbPath:f.matchDbPath,backupDir:f.backups});
      try{
        const persisted=(await reopening.load(second.matchId))!;
        expect(hashState(persisted.gameState)).toBe(hashState(paused.gameState));
        expect(persisted.match.matchInterruption).toEqual(paused.match.matchInterruption);
        expect(persisted.match.playerClock).toEqual(paused.match.playerClock);
        expect(persisted.gameState.corp.rd).toEqual(paused.gameState.corp.rd);
        expect(persisted.gameState.runner.stack).toEqual(paused.gameState.runner.stack);
        expect(persisted.gameState.randomCounter).toBe(paused.gameState.randomCounter);
        expect(persisted.gameState.randomDrawRecords).toEqual(paused.gameState.randomDrawRecords);
        expect(persisted.privateSealedSolo).toEqual(paused.privateSealedSolo);
      }finally{reopening.close();}
      for(const [actor,prepared] of [[f.owner,owner],[f.guest,guest]] as const){
        const saved=(await f.json<{session:SealedSessionView}>(await f.call(actor,path),200)).session;
        expect(saved.poolId).toBe(prepared.poolId);
        expect(saved.possession).toEqual(prepared.possession);
        expect(saved.registrations).toEqual(prepared.registrations);
        expect(saved.expiresAt).toBe(new Date(deadline).toISOString());
      }

      // Restart all server services over the exact same SQLite files at day 99;
      // existing authenticated cookies, preparation, pool and match must survive.
      phase="server restart and joint account resume";
      f.advance(99*86400000);
      await f.restart();
      const reopened=(await f.storage.load(second.matchId))!;
      expect(reopened.match.matchInterruption).toEqual(paused.match.matchInterruption);
      expect(hashState(reopened.gameState)).toBe(hashState(paused.gameState));
      expect(reopened.match.playerClock).toEqual(paused.match.playerClock);
      for(const [actor,prepared] of [[f.owner,owner],[f.guest,guest]] as const){
        const list=await f.json<{matches:Array<{matchId:string;matchInterruption?:{resumeDeadline:string}}>;capacity:{storedEncounters?:{used:number;limit:number}}}>(
          await f.call(actor,"/api/account/active-matches"),200);
        expect(list.matches).toEqual(expect.arrayContaining([expect.objectContaining({
          matchId:second.matchId,matchInterruption:expect.objectContaining({resumeDeadline:new Date(deadline).toISOString()}),
        })]));
        expect(list.capacity.storedEncounters).toEqual({used:1,limit:5});
        const saved=(await f.json<{session:SealedSessionView}>(await f.call(actor,path),200)).session;
        expect(saved.poolId).toBe(prepared.poolId);
        expect(saved.possession).toEqual(prepared.possession);
        expect(saved.registrations).toEqual(prepared.registrations);
      }
      const restartOwner=await f.ready(f.owner),restartGuest=await f.ready(f.guest);
      const resumePath="/api/account/matches/"+second.matchId+"/resume";
      const storedBefore=(await f.storage.load(second.matchId))!;
      const firstResume=await f.json<{awaitingPeer:boolean}>(await f.call(f.owner,resumePath,{
        knownMatchVersion:storedBefore.match.matchVersion,readyId:restartOwner.readyId,
      }),202);
      expect(firstResume.awaitingPeer).toBe(true);
      const stillSaved=(await f.storage.load(second.matchId))!;
      expect(stillSaved.match.matchInterruption).toEqual(paused.match.matchInterruption);
      expect(stillSaved.match.matchResumePending).toBeUndefined();
      const resumedGuest=await f.json<PrivateStart>(await f.call(f.guest,resumePath,{
        knownMatchVersion:storedBefore.match.matchVersion,readyId:restartGuest.readyId,
      }),200);
      const resumedOwner=(await restartOwner.receive("account_match_resumed")).payload as unknown as PrivateStart;
      expect(resumedGuest.matchId).toBe(second.matchId);
      expect(resumedOwner.matchId).toBe(second.matchId);
      expect(resumedGuest.side).toBe(second.side);
      expect(resumedOwner.side).toBe(delivered.side);
      expect(resumedGuest.sessionToken===second.sessionToken).toBe(false);
      expect(resumedOwner.sessionToken===delivered.sessionToken).toBe(false);
      expect(JSON.stringify(resumedGuest).includes(resumedOwner.sessionToken)).toBe(false);
      expect(JSON.stringify(resumedOwner).includes(resumedGuest.sessionToken)).toBe(false);
      for(const [socket,response] of [[restartOwner,resumedOwner],[restartGuest,resumedGuest]] as const){
        socket.socket.send(JSON.stringify({type:"join_match",payload:{
          matchId:response.matchId,side:response.side,sessionToken:response.sessionToken,
        }}));
        await socket.receive("match_joined");
      }
      const resumed=(await f.storage.load(second.matchId))!;
      expect(resumed.match.matchInterruption).toBeUndefined();
      expect(resumed.match.matchResumePending).toBeUndefined();
      expect(resumed.match.status).toBe("active");
      expect(hashState(resumed.gameState)).toBe(hashState(paused.gameState));
      expect(resumed.gameState.corp.rd).toEqual(paused.gameState.corp.rd);
      expect(resumed.gameState.runner.stack).toEqual(paused.gameState.runner.stack);
      expect(resumed.gameState.randomCounter).toBe(paused.gameState.randomCounter);
      expect(resumed.gameState.randomDrawRecords).toEqual(paused.gameState.randomDrawRecords);
      expect(resumed.privateSealedSolo).toEqual(paused.privateSealedSolo);
      const frozenClock=paused.match.playerClock;
      const resumedClock=resumed.match.playerClock;
      expect(frozenClock?.mode).toBe("player_clock");
      expect(resumedClock?.mode).toBe("player_clock");
      if(frozenClock?.mode!=="player_clock"||resumedClock?.mode!=="player_clock")throw new Error("Missing timed clock");
      expect(resumedClock.remainingMs).toEqual(frozenClock.remainingMs);
      expect(resumedClock.consumedMs).toEqual(frozenClock.consumedMs);
      expect(resumedClock.startingTimeMs).toBe(frozenClock.startingTimeMs);
      expect(resumedClock.gracePeriodMs).toBe(frozenClock.gracePeriodMs);
      expect(await f.storage.list()).toHaveLength(1);
      expect(await f.sessionCount()).toBe(1);
      expect(f.sealed.encounters.load(owner.sessionId,f.now())).toMatchObject({
        encounterId:owner.sessionId,matchId:second.matchId,state:"active",
      });
    }catch(error){throw new Error("S4 phase: "+phase,{cause:error});}
    finally{await f.close();}
  },20_000);

  it("atomically reserves the last shared slot for both accounts, without blocking a normal Constructed start",async()=>{
    const f=await fixture(1);
    try{
      const proposals=await Promise.all([propose(f,"s4-capacity-first"),propose(f,"s4-capacity-second")]);
      expect(await f.sessionCount()).toBe(0);
      const responses=await Promise.all(proposals.map(p=>accept(f,p)));
      expect(responses.filter(r=>r.status===201)).toHaveLength(1);
      expect(responses.filter(r=>r.status>=400)).toHaveLength(1);
      expect(await f.sessionCount()).toBe(1);
      for(const actor of [f.owner,f.guest]){
        expect(f.sealed.encounters.count(actor.accountId,Date.now(),1).used).toBe(1);
      }
      const rejected=await f.call(f.owner,"/api/account/sealed",{requestId:"s4-capacity-no-new-deal",recipe,initialSide:"corp"});
      expect(rejected.status).toBeGreaterThanOrEqual(400);
      expect(await f.sessionCount()).toBe(1);
      const normal=await f.call(f.owner,"/api/matches",{
        hostSide:"corp",mode:"human_vs_human",isPublic:false,
        participantADecks:{runnerDeckSnapshotId:"standard_standard_runner_bit_denial_lock_1.1.0",corpDeckSnapshotId:"standard_standard_corp_cheap_bag_tricks_1.1.0"},
        countdownSeconds:3,
      });
      expect(normal.status).toBe(201);
      expect(await f.storage.list()).toHaveLength(1);
      expect(f.sealed.encounters.count(f.owner.accountId,Date.now(),1).used).toBe(1);
    }finally{await f.close();}
  });

  it("protects the existing five shared slots and rejects a Constructed conscious pause without displacing any reservation",async()=>{
    const f=await fixture();
    try{
      // Four preexisting synthetic durable PVP preparations. The fifth is
      // actually allocated over HTTP below, and neither competing acceptance
      // can consume a sixth or partially reserve the peer's account.
      for(let i=0;i<4;i++)f.sealed.encounters.reserve({
        encounterId: "s4-preexisting-preparation-"+i,
        mode:"sealed",kind:"pvp",accountIds:[f.owner.accountId,f.other.accountId],
        state:"preparing",nowMs:f.now(),retentionDays:100,maxTotal:5,
      });
      const proposals=await Promise.all([propose(f,"s4-full-five-one"),propose(f,"s4-full-five-two")]);
      expect(await f.sessionCount()).toBe(0);
      const responses=await Promise.all(proposals.map(p=>accept(f,p)));
      expect(responses.filter(r=>r.status===201)).toHaveLength(1);
      expect(responses.filter(r=>r.status>=400)).toHaveLength(1);
      expect(await f.sessionCount()).toBe(1);
      expect(f.sealed.encounters.count(f.owner.accountId,f.now()).used).toBe(5);
      expect(f.sealed.encounters.count(f.guest.accountId,f.now()).used).toBe(1);
      const before=f.sealed.encounters.list(f.owner.accountId,f.now());
      const rejected=await f.call(f.owner,"/api/account/sealed",{requestId:"s4-full-five-denied",recipe,initialSide:"corp"});
      expect(rejected.status).toBeGreaterThanOrEqual(400);
      expect(await f.sessionCount()).toBe(1);
      const decks={runnerDeckSnapshotId:"standard_standard_runner_bit_denial_lock_1.1.0",corpDeckSnapshotId:"standard_standard_corp_cheap_bag_tricks_1.1.0"};
      const host=await f.json<{matchId:string;joinUrl:string;hostSide:Side;hostSessionToken:string}>(
        await f.call(f.owner,"/api/matches",{
          hostSide:"corp",mode:"human_vs_human",isPublic:false,participantADecks:decks,countdownSeconds:3,
        }),201);
      const joined=await f.json<{side:Side;sessionToken:string}>(
        await f.call(f.guest,"/api/matches/"+host.matchId+"/join",{
          token:new URL(host.joinUrl).searchParams.get("joinToken"),...decks,
        }),200);
      const a={matchId:host.matchId,side:host.hostSide,sessionToken:host.hostSessionToken};
      const b={matchId:host.matchId,side:joined.side,sessionToken:joined.sessionToken};
      await f.service.setConnected(a.matchId,a.side,a.sessionToken,true,undefined,{});
      await f.service.setConnected(b.matchId,b.side,b.sessionToken,true,undefined,{});
      expect((await f.service.setLobbyReady({...a,ready:true})).ok).toBe(true);
      expect((await f.service.setLobbyReady({...b,ready:true})).ok).toBe(true);
      f.advance(4000);
      expect((await f.service.activateLobbyCountdown(host.matchId)).ok).toBe(true);
      const active=(await f.storage.load(host.matchId))!;
      expect(active.match.status).toBe("active");
      const pause=await f.call(f.guest,"/api/matches/"+host.matchId+"/pause",{
        side:b.side,sessionToken:b.sessionToken,knownMatchVersion:active.match.matchVersion,action:"request",
      });
      expect(pause.status).toBe(409);
      const pauseError=await pause.json();
      expect(pauseError.error?.code).toBe("match_storage_limit");
      const after=(await f.storage.load(host.matchId))!;
      expect(after.match.matchPauseRequest).toBeUndefined();
      expect(after.match.matchInterruption).toBeUndefined();
      expect(hashState(after.gameState)).toBe(hashState(active.gameState));
      expect(f.sealed.encounters.list(f.owner.accountId,f.now())).toEqual(before);
      expect(f.sealed.encounters.count(f.guest.accountId,f.now()).used).toBe(1);
      expect(f.sealed.encounters.load(host.matchId,f.now())).toBeUndefined();
    }finally{await f.close();}
  },20_000);
});
