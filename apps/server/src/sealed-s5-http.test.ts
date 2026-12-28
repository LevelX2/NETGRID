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
  type SealedBuildSettings,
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
import { MultiplayerService, type StoredMatch } from "./multiplayer";
import { SealedSessionService } from "./sealed-sessions";
import { SqliteMatchStorage } from "./storage-sqlite";

const origin = "http://127.0.0.1:3100";
const password = "Synthetic S5 isolated series passphrase 2026";
const recipe = {
  ...DEFAULT_SEALED_RECIPE,
  sides: "fixed" as const,
  boosters: [{ setId: "originalset-v1" as const, revision: "v1" as const, count: 16 }],
};
const facts = new Map(listSealedCardFacts().map((card) => [card.cardId, card]));

function ownDeck(view: SealedSessionView, side: Side, alternative=false): DeckCardEntry[] {
  const available = view.possession.flatMap(({ cardId, quantity }) =>
    facts.get(cardId)?.side === side ? Array.from({ length: quantity }, () => cardId) : [],
  );
  let ids = (alternative ? available.slice().reverse() : available).slice(0, 45);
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
    const filler=available.filter((id) => facts.get(id)?.type !== "agenda");
    ids = [...agendas, ...(alternative ? filler.slice().reverse() : filler).slice(0, 45 - agendas.length)];
  }
  expect(ids).toHaveLength(45);
  const counts = new Map<number, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].sort(([a],[b]) => a-b).map(([cardId,quantity]) => ({cardId,quantity}));
}

type Credentials = { cookie: string; csrfToken: string; accountId: string };
type PrivateStart = ApiSidePayload & { sessionToken: string; reconnectToken: string };
type Wire = { type: string; payload: Record<string, unknown> };

async function fixture(maxTotal=5,injectAiFailure=false) {
  const dir = mkdtempSync(join(tmpdir(), "netgrid-sealed-s5-http-"));
  const dbPath = join(dir, "accounts.sqlite");
  const backups = join(dir, "backups");
  const openAuth=()=>new AccountAuthService(new SqliteAccountStorage({ dbPath, backupDir: backups }), {
    tokenSalt:"sealed-s5-test-account",passwordKdf:TEST_ACCOUNT_PASSWORD_KDF,
  });
  const initialAuth=openAuth();
  const a = await initialAuth.bootstrapAdmin({loginName:"s5owner",displayName:"S5Owner",password});
  const b = await initialAuth.createAccountWithPassword({loginName:"s5guest",displayName:"S5Guest",password});
  const outsider = await initialAuth.createAccountWithPassword({loginName:"s5outside",displayName:"S5Outside",password});
  let nowMs=Date.now();
  const matchDbPath=join(dir,"matches.sqlite");
  const performancePath=join(dir,"performance.sqlite");
  async function start(accountAuth:AccountAuthService){
    const sealed = new SealedSessionService({dbPath,backupDir:backups,nowMs:()=>nowMs});
    const statistics = new AccountMatchStatisticsService(new SqliteAccountStatisticsStorage({dbPath,backupDir:backups}));
    const storage = new SqliteMatchStorage({dbPath:matchDbPath,backupDir:backups,performanceTarget:{path:performancePath,revision:"83934ebca4ee6970293021e27216ea586e8669c5",channel:"local"}});
    const service = new MultiplayerService(storage,{tokenSalt:"sealed-s5-test-match",now:()=>new Date(nowMs).toISOString(),...(injectAiFailure?{chooseAiAction:()=>{throw Error("synthetic-s5-ai-failure");}}:{})});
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
  const owner=await login("s5owner",a.account.accountId);
  const guest=await login("s5guest",b.account.accountId);
  const other=await login("s5outside",outsider.account.accountId);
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
  async function ready(actor:Credentials,waitingMatchId?:string){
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
    socket.send(JSON.stringify({type:"account_ready",payload:waitingMatchId?{waitingMatchId}:{}}));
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
    owner,guest,other,call,json,ready,sessionCount,dbPath,matchDbPath,performancePath,backups,
    disconnectAll:async()=>{for(const socket of sockets){if(socket.readyState===WebSocket.OPEN){const closed=once(socket,"close");socket.close();await closed;}}},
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

type BuildSettings=SealedBuildSettings;
const swapSettings:BuildSettings={
  timing:"sync",initialMinutes:30,deckChange:false,betweenMinutes:10,
  allowFallback:false,matchFormat:"two_game_side_swap",gamesPlanned:2,
};
const fixedSettings:BuildSettings={
  ...swapSettings,timing:"async",matchFormat:"fixed_pairing_repeat",
};
const fourSettings:BuildSettings={
  ...swapSettings,deckChange:true,allowFallback:true,gamesPlanned:4,
};
function recipeFor(settings:BuildSettings) {
  return {...recipe,sides:settings.matchFormat==="two_game_side_swap"?"side-swap" as const:"fixed" as const};
}
async function loadView(f:Fixture,actor:Credentials,path:string) {
  return (await f.json<{session:SealedSessionView}>(await f.call(actor,path),200)).session;
}
async function build(f:Fixture,actor:Credentials,path:string,input:object) {
  return (await f.json<{session:SealedSessionView}>(await f.call(actor,path+"/build",input),200)).session;
}
async function deal(f:Fixture,settings:BuildSettings,requestId:string) {
  const requestRecipe=recipeFor(settings);
  const preview=await f.json<{feasibility:{status:string}}>(
    await f.call(f.owner,"/api/account/sealed/preview",{recipe:requestRecipe}),200);
  expect(preview.feasibility.status).not.toBe("impossible");
  expect(await f.sessionCount()).toBe(0);
  const proposal=(await f.json<{proposal:SealedPvpProposalView}>(
    await f.call(f.owner,"/api/account/sealed/proposals",{
      requestId,recipe:requestRecipe,initialSide:"corp",buildSettings:settings,
    }),201,
  )).proposal;
  expect(proposal.role).toBe("owner");
  expect(await f.sessionCount()).toBe(settings.timing==="async"?1:0);
  const early=settings.timing==="async"
    ? await loadView(f,f.owner,"/api/account/sealed/"+proposal.proposalId)
    : undefined;
  if (early) {
    expect(early.invitationPending).toBe(true);
    expect(early.build?.poolVisible).toBe(true);
  }
  const guest=(await f.json<{session:SealedSessionView}>(
    await f.call(f.guest,"/api/account/sealed/proposals/"+proposal.invitationCode+"/accept",{
      recipe:requestRecipe,initialSide:"corp",buildSettings:settings,
    }),201,
  )).session;
  const path="/api/account/sealed/"+guest.sessionId;
  const owner=await loadView(f,f.owner,path);
  expect(owner.sessionId).toBe(guest.sessionId);
  expect(owner.invitationPending).toBeUndefined();
  if (early) expect(owner.poolId).toBe(early.poolId);
  expect(await f.sessionCount()).toBe(1);
  expect(owner.initialSide).toBe("corp");
  expect(guest.initialSide).toBe("runner");
  return {path,owner,guest};
}
async function beginJoint(f:Fixture,path:string,previousMatchId?:string){
  const ownerWs=await f.ready(f.owner,previousMatchId),guestWs=await f.ready(f.guest,previousMatchId);
  const first=await f.json<{session:SealedSessionView;awaitingPeer:boolean}>(await f.call(f.owner,path+"/build",{action:"begin",readyId:ownerWs.readyId}),202);
  expect(first.awaitingPeer).toBe(true);
  expect(first.session.build?.deadlineAt).toBeUndefined();
  if(!previousMatchId)expect(first.session.build?.poolVisible).toBe(false);
  const guest=(await f.json<{session:SealedSessionView}>(await f.call(f.guest,path+"/build",{action:"begin",readyId:guestWs.readyId}),200)).session;
  return {owner:await loadView(f,f.owner,path),guest};
}
async function draftFor(f:Fixture,actor:Credentials,path:string,view:SealedSessionView,side:Side,alternative=false) {
  const cards=ownDeck(view,side,alternative);
  const name="Synthetic-"+side+(alternative?"-alternative":"-baseline");
  const next=(await f.json<{session:SealedSessionView}>(await f.call(actor,path+"/drafts",{
    draft:{name,side,cards},
  }),201)).session;
  const draft=next.drafts.find(d=>d.deck.name===name);
  if(!draft)throw Error("Missing registered synthetic draft");
  expect(draft.deck.validationStatus).toBe("valid");
  return {view:next,draft,cards};
}
async function registerFor(f:Fixture,actor:Credentials,path:string,draft:{draftId:string;version:number}){
  return (await f.json<{session:SealedSessionView}>(await f.call(actor,path+"/register",{
    draftId:draft.draftId,expectedVersion:draft.version,
  }),200)).session;
}
async function registerAll(f:Fixture,actor:Credentials,path:string,initial:SealedSessionView) {
  let view=initial;
  for(const side of initial.requiredSides){
    const value=await draftFor(f,actor,path,view,side);
    view=await registerFor(f,actor,path,value.draft);
  }
  expect(view.build?.ownReady).toBe(true);
  return view;
}
type Ready=Awaited<ReturnType<Fixture["ready"]>>;
type LiveSeat={response:PrivateStart,socket:Ready,actor:Credentials};
type LiveGame={owner:LiveSeat;guest:LiveSeat;matchId:string;initial:StoredMatch};
async function joinLive(f:Fixture,ownerResponse:PrivateStart,guestResponse:PrivateStart,ownerWs:Ready,guestWs:Ready):Promise<LiveGame>{
  const matchId=ownerResponse.matchId;
  expect(guestResponse.matchId).toBe(matchId);
  expect(ownerResponse.side).not.toBe(guestResponse.side);
  expect(Boolean(ownerResponse.sessionToken)&&ownerResponse.sessionToken!==guestResponse.sessionToken).toBe(true);
  expect(JSON.stringify(ownerResponse).includes(guestResponse.sessionToken)).toBe(false);
  expect(JSON.stringify(guestResponse).includes(ownerResponse.sessionToken)).toBe(false);
  for(const [response,socket] of [[ownerResponse,ownerWs],[guestResponse,guestWs]] as const){
    expect(response.playerView.side).toBe(response.side);
    expect(Object.hasOwn(response.playerView.opponent,"gripOrHq")).toBe(false);
    socket.socket.send(JSON.stringify({type:"join_match",payload:{
      matchId,side:response.side,sessionToken:response.sessionToken,
    }}));
    await socket.receive("match_joined");
  }
  const initial=(await f.storage.load(matchId))!;
  expect(initial.match.status).toBe("active");
  return {matchId,initial,owner:{actor:f.owner,response:ownerResponse,socket:ownerWs},guest:{actor:f.guest,response:guestResponse,socket:guestWs}};
}
function firstStartBody(view:SealedSessionView,readyId:string,settings:BuildSettings) {
  return {
    acquisitionMode:"sealed",sealedSessionId:view.sessionId,playMode:"human_vs_human",
    hostSide:view.initialSide,readyId,isPublic:false,
    settings:{matchFormat:settings.matchFormat,rulesFormatId:"unlimited",cardPool:view.matchCardPool,seriesGamesPlanned:settings.gamesPlanned},
  };
}
async function startInitial(f:Fixture,owner:SealedSessionView,guest:SealedSessionView,settings:BuildSettings){
  const ownerWs=await f.ready(f.owner),guestWs=await f.ready(f.guest);
  const initial=await f.json<{awaitingPeer:boolean}>(await f.call(f.owner,"/api/matches",firstStartBody(owner,ownerWs.readyId,settings)),202);
  expect(initial.awaitingPeer).toBe(true);
  expect(await f.storage.list()).toHaveLength(0);
  const guestResponse=await f.json<PrivateStart>(await f.call(f.guest,"/api/matches",firstStartBody(guest,guestWs.readyId,settings)),201);
  const ownerResponse=(await ownerWs.receive("account_match_resumed")).payload as unknown as PrivateStart;
  return joinLive(f,ownerResponse,guestResponse,ownerWs,guestWs);
}
async function legalOpening(f:Fixture,game:LiveGame) {
  // Native legal actions: both actual mulligan choices, mandatory draw, and
  // a regular click. Transport actions use opaque numeric offer IDs.
  let regular=false;
  for(let i=0;i<8;i++){
    const current=(await f.storage.load(game.matchId))!;
    const seat=[game.owner,game.guest].find(p=>p.response.side===current.gameState.activeSide)!;
    seat.socket.drain("state_update");
    const fresh=seat.socket.receive("state_update");
    seat.socket.socket.send(JSON.stringify({type:"request_state_update",payload:{}}));
    const payload=(await fresh).payload as unknown as ApiSidePayload;
    const choice=payload.playerView.pendingChoice;
    const legal=payload.playerView.legalActions;
    const action=choice?.source==="setup.mulligan"
      ? legal.find(a=>a.type==="resolve_choice")
      : legal.find(a=>a.type==="mandatory_draw")??legal.find(a=>a.type==="gain_credit");
    if(!action)throw Error("No permitted native opening action at "+payload.playerView.timingPoint);
    const keep=choice?.options.find(o=>o.presentation==="keep");
    if(choice?.source==="setup.mulligan"&&!keep)throw Error("No actual keep offer");
    seat.socket.socket.send(JSON.stringify({type:"submit_action",payload:{
      matchId:game.matchId,side:seat.response.side,actionId:action.actionId,
      clientKnownMatchVersion:payload.matchVersion,clientKnownStateVersion:payload.playerView.stateVersion,
      idempotencyKey:"s5-native-opening-"+i,
      ...(keep&&choice?{selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[keep.id]}}:{}),
    }}));
    await seat.socket.receive("action_receipt");
    const after=(await f.storage.load(game.matchId))!;
    expect(after.gameState.stateVersion).toBeGreaterThan(current.gameState.stateVersion);
    if(action.type==="gain_credit"){regular=true;break;}
  }
  expect(regular).toBe(true);
  const after=(await f.storage.load(game.matchId))!;
  const replay=replayEvents(game.initial.gameState,after.gameState.eventLog.filter(e=>e.stateVersionAfter>game.initial.gameState.stateVersion));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after.gameState));
  return after;
}
async function finishNative(f:Fixture,game:LiveGame,loser:"owner"|"guest"="guest"){
  const before=await legalOpening(f,game);
  const seat=game[loser];
  // This is a genuine normal forfeit of this game, not a forged winner/state.
  // Leave native series continuation and rating/chronicle handling unchanged.
  const response=await f.call(seat.actor,"/api/matches/"+game.matchId+"/forfeit",{
    side:seat.response.side,sessionToken:seat.response.sessionToken,scope:"game",
  });
  const result=await f.json<{ok:boolean}>(response,200);
  expect(result.ok).toBe(true);
  const after=(await f.storage.load(game.matchId))!;
  expect(after.match.status).toBe("forfeited");
  expect(after.match.series).toBeDefined();
  expect(after.gameState.stateVersion).toBeGreaterThanOrEqual(before.gameState.stateVersion);
  expect(after.lifecycleResult?.reason).toBe("forfeit");
  expect(after.lifecycleResult?.finalEngineStateHash).toBe(hashState(before.gameState));
  expect(hashState(after.gameState)).toBe(hashState(before.gameState));
  return after;
}
async function nextGame(f:Fixture,path:string,previous:LiveGame,expectedNumber:number,concurrent=false){
  const before=await f.storage.list();
  const ownerWs=await f.ready(f.owner,previous.matchId),guestWs=await f.ready(f.guest,previous.matchId);
  const first=await f.json<{awaitingPeer:boolean}>(await f.call(f.owner,path+"/next",{readyId:ownerWs.readyId}),202);
  expect(first.awaitingPeer).toBe(true);
  expect(await f.storage.list()).toHaveLength(before.length);
  const responses=await Promise.all(
    Array.from({length:concurrent?2:1},()=>f.call(f.guest,path+"/next",{readyId:guestWs.readyId})),
  );
  expect(responses.filter(r=>r.status===201)).toHaveLength(1);
  const success=responses.find(r=>r.status===201)!;
  const guestResponse=await f.json<PrivateStart>(success,201);
  const ownerResponse=(await ownerWs.receive("account_match_resumed")).payload as unknown as PrivateStart;
  const game=await joinLive(f,ownerResponse,guestResponse,ownerWs,guestWs);
  expect(game.matchId).not.toBe(previous.matchId);
  expect(await f.storage.list()).toHaveLength(before.length+1);
  const predecessor=(await f.storage.load(previous.matchId))!;
  expect(predecessor.match.series?.nextMatchId).toBe(game.matchId);
  expect(game.initial.match.series).toMatchObject({
    seriesId:predecessor.match.series?.seriesId,gameNumber:expectedNumber,
    previousMatchId:previous.matchId,
  });
  const resultIds=game.initial.match.series!.results.map(r=>r.matchId);
  expect(resultIds).toHaveLength(expectedNumber-1);
  expect(new Set(resultIds).size).toBe(resultIds.length);
  expect(await f.statistics.bindingsForMatch(game.matchId)).toEqual(expect.arrayContaining([
    expect.objectContaining({accountId:f.owner.accountId,participantSlot:"player_a"}),
    expect.objectContaining({accountId:f.guest.accountId,participantSlot:"player_b"}),
  ]));
  return game;
}
function assertNativeDeck(game:LiveGame,owner:SealedSessionView,guest:SealedSessionView,expectedCards?:Partial<Record<"owner"|"guest",DeckCardEntry[]>>){
  const sealed=game.initial.privateSealedSolo!;
  expect(sealed.pvp).toBe(true);
  expect(sealed.sessionId).toBe(owner.sessionId);
  for(const [role,prepared] of [["owner",owner],["guest",guest]] as const){
    const side=game[role].response.side;
    const snapshot=sealed[side];
    const actual=new Map<number,number>();
    for(const card of Object.values(game.initial.gameState.cardInstances)){
      if(card.owner===side&&card.instanceId!==game.initial.gameState[side].identity)
        actual.set(card.definitionId,(actual.get(card.definitionId)??0)+1);
    }
    const cards=[...actual].sort(([a],[b])=>a-b).map(([cardId,quantity])=>({cardId,quantity}));
    const snapshotCards=snapshot.cards.map(({cardId,quantity})=>({cardId,quantity})).sort((a,b)=>a.cardId-b.cardId);
    expect(cards).toEqual(snapshotCards);
    expect(snapshot.immutable).toBe(true);
    expect(snapshot.validation.ok).toBe(true);
    const owned=new Map(prepared.possession.map(c=>[c.cardId,c.quantity]));
    for(const card of cards)expect(owned.get(card.cardId)??0).toBeGreaterThanOrEqual(card.quantity);
    if(expectedCards?.[role])expect(cards).toEqual(expectedCards[role]);
  }
}
function assertNoSealedPerformance(f:Fixture){
  const db=new DatabaseSync(f.performancePath,{readOnly:true});
  try{
    const rows=db.prepare("SELECT count(*) AS n FROM deck_performance_samples").get() as {n:number};
    const summaries=db.prepare("SELECT count(*) AS n FROM deck_performance_summaries").get() as {n:number};
    expect(rows.n).toBe(0);
    expect(summaries.n).toBe(0);
  }finally{db.close();}
}
function assertPastRecord(original:StoredMatch,current:StoredMatch){
  expect(hashState(current.gameState)).toBe(hashState(original.gameState));
  expect(current.gameState.eventLog).toEqual(original.gameState.eventLog);
  expect(current.privateSealedSolo).toEqual(original.privateSealedSolo);
  expect(current.lifecycleResult).toEqual(original.lifecycleResult);
}

describe("S5 native authenticated Sealed series",()=>{
  it.each([fixedSettings,swapSettings])("binds public invitation options, rejects divergence, persists and applies them to native series $matchFormat",async(baseSettings)=>{
    const f=await fixture();
    try {
      const play={traceRulesProfile:"classic_blind_corp_ties",playerClock:{mode:"player_clock",startingTimeMs:900_000,gracePeriodMs:5000,graceReset:"action"}} as const;
      const settings={...baseSettings,play};
      const proposal=(await f.json<{proposal:SealedPvpProposalView}>(await f.call(f.owner,"/api/account/sealed/proposals",{requestId:"s14-options-series",recipe:recipeFor(settings),initialSide:"corp",buildSettings:settings}),201)).proposal;
      const preview=(await f.json<{proposal:SealedPvpProposalView}>(await f.call(f.guest,"/api/account/sealed/proposals/"+proposal.invitationCode),200)).proposal;
      expect(preview.buildSettings?.play).toEqual(play);
      const accept="/api/account/sealed/proposals/"+proposal.invitationCode+"/accept";
      expect((await f.call(f.guest,accept,{recipe:recipeFor(settings),initialSide:"corp",buildSettings:{...settings,play:{...play,traceRulesProfile:"modern_open"}}})).status).toBe(409);
      const guest=(await f.json<{session:SealedSessionView}>(await f.call(f.guest,accept,{recipe:recipeFor(settings),initialSide:"corp",buildSettings:settings}),201)).session;
      const path="/api/account/sealed/"+guest.sessionId;
      const begun=settings.timing==="sync"?await beginJoint(f,path):{owner:await loadView(f,f.owner,path),guest};
      const owner=await registerAll(f,f.owner,path,begun.owner);
      const registeredGuest=await registerAll(f,f.guest,path,begun.guest);
      expect(owner.build?.settings.play).toEqual(play);
      expect(registeredGuest.build?.settings.play).toEqual(play);
      await f.restart();
      const own=await loadView(f,f.owner,path), peer=await loadView(f,f.guest,path);
      expect(own.build?.settings.play).toEqual(play); expect(peer.build?.settings.play).toEqual(play);
      const invalid=firstStartBody(own,"none",settings);
      for(const change of [{traceRulesProfile:"modern_open"},{playerClock:{mode:"none"}},{playerClock:{mode:"player_clock",startingTimeMs:1}}]){
        expect((await f.call(f.owner,"/api/matches",{...invalid,settings:{...invalid.settings,...change}})).status).toBe(400);
      }
      const game=await startInitial(f,own,peer,settings);
      expect(game.initial.match.settings).toMatchObject(play);
      expect(game.initial.gameState.traceRulesProfile).toBe(play.traceRulesProfile);
      await finishNative(f,game);
      await loadView(f,f.owner,path);
      const next=await nextGame(f,path,game,2);
      expect(next.initial.match.settings).toMatchObject(play);
      expect(next.initial.gameState.traceRulesProfile).toBe(play.traceRulesProfile);
      expect(next.owner.response.side).toBe(settings.matchFormat==="two_game_side_swap"?"runner":"corp");
    }finally{await f.close();}
  },25000);
  it.each([ ["runner","oldboy",false],["runner","maestro",true],["corp",undefined,false] ] as const)("persists Solo %s %s and applies the actual configured clock and bot", async(side,variant,timed)=>{
    const f=await fixture();
    try {
      const play:NonNullable<BuildSettings["play"]>={traceRulesProfile:"classic_blind",playerClock:timed?{mode:"player_clock",startingTimeMs:1_200_000,gracePeriodMs:10000,graceReset:"player_change"}:{mode:"none"},...(variant?{corpAiVariant:variant}:{}),aiTraceMode:timed?"detailed":"off"} as const;
      const {gamesPlanned:_gamesPlanned,...single}=fixedSettings;
      const settings:BuildSettings={...single,timing:timed?"sync":"async",matchFormat:"rules_match",play};
      const {initialMinutes,betweenMinutes:_between,allowFallback:_fallback,...active}=settings;
      const input={requestId:"s14-solo-options",recipe:recipeFor(settings),initialSide:side,buildSettings:{...active,...(timed?{initialMinutes}:{})}};
      expect((await f.call(f.owner,"/api/account/sealed",{...input,buildSettings:{...settings,play:{...play,playerClock:{mode:"player_clock",startingTimeMs:-1}}}})).status).toBe(400);
      if(timed) expect((await f.call(f.guest,"/api/account/sealed",input)).status).toBe(400);
      let view=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,"/api/account/sealed",input),201)).session;
      const path="/api/account/sealed/"+view.sessionId;
      if(timed) view=await build(f,f.owner,path,{action:"begin"});
      expect(Boolean(view.build?.deadlineAt)).toBe(timed);
      view=await registerAll(f,f.owner,path,view);
      await f.restart();
      view=await loadView(f,f.owner,path);
      expect(view.build?.settings.play).toEqual(play);
      const body={acquisitionMode:"sealed",sealedSessionId:view.sessionId,playMode:"human_vs_ai",hostSide:side,humanSide:side,aiPacingMode:"manual",isPublic:false,settings:{matchFormat:"rules_match",rulesFormatId:"unlimited",cardPool:view.matchCardPool}};
      if(variant) expect((await f.call(f.owner,"/api/matches",{...body,corpAiVariant:variant==="oldboy"?"maestro":"oldboy"})).status).toBe(400);
      const created=await f.json<{matchId:string}>(await f.call(f.owner,"/api/matches",body),201);
      const match=(await f.storage.load(created.matchId))!;
      expect(match.match.mode).toBe(side==="runner"?"human_runner_vs_corp_ai":"human_corp_vs_runner_ai");
      expect(match.match.settings.traceRulesProfile).toBe(play.traceRulesProfile);
      if(timed) expect(match.match.settings.playerClock).toEqual(play.playerClock);
      else expect(match.match.settings.playerClock).toBeUndefined();
      if(variant) expect(match.match.corpAiVariant).toBe(variant);
      expect(match.match.aiTraceMode).toBe(timed?"detailed":undefined);
    }finally{await f.close();}
  },25000);
  it("carries selected Maestro through a native Solo side swap from Runner-bot to Corp-bot",async()=>{
    const f=await fixture();
    try {
      const play={corpAiVariant:"maestro",traceRulesProfile:"classic_blind",playerClock:{mode:"none"}} as const;
      const settings={...swapSettings,timing:"async" as const,play};
      let view=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,"/api/account/sealed",{requestId:"s14-solo-side-swap",recipe:recipeFor(settings),initialSide:"corp",buildSettings:settings}),201)).session;
      const path="/api/account/sealed/"+view.sessionId;
      view=await registerAll(f,f.owner,path,view);
      const first=await f.json<{matchId:string;hostSide:Side;hostSessionToken:string}>(await f.call(f.owner,"/api/matches",{acquisitionMode:"sealed",sealedSessionId:view.sessionId,playMode:"human_vs_ai",hostSide:"corp",humanSide:"corp",aiPacingMode:"manual",isPublic:false,settings:{matchFormat:settings.matchFormat,seriesGamesPlanned:2,rulesFormatId:"unlimited",cardPool:view.matchCardPool}}),201);
      const before=(await f.storage.load(first.matchId))!;
      expect(before.match.mode).toBe("human_corp_vs_runner_ai");
      expect(before.match.corpAiVariant).toBe("maestro");
      const ended=await f.json<{ok:boolean}>(await f.call(f.owner,"/api/matches/"+first.matchId+"/forfeit",{side:first.hostSide,sessionToken:first.hostSessionToken,scope:"game"}),200);
      expect(ended.ok).toBe(true);
      await loadView(f,f.owner,path);
      const next=await f.json<PrivateStart>(await f.call(f.owner,path+"/next",{}),201);
      const match=(await f.storage.load(next.matchId))!;
      expect(next.side).toBe("runner");
      expect(match.match.mode).toBe("human_runner_vs_corp_ai");
      expect(match.match.corpAiVariant).toBe("maestro");
      expect(match.match.settings.traceRulesProfile).toBe("classic_blind");
      expect(match.match.settings.playerClock).toBeUndefined();
    }finally{await f.close();}
  },25000);
  it("returns the actual Solo/PvP cancellation and invitation withdrawal outcomes to the private preparation list without extending deadlines",async()=>{
    const f=await fixture();
    try {
      const solo=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,"/api/account/sealed",{requestId:"s15-solo-cancel",recipe:recipeFor(fixedSettings),initialSide:"corp",buildSettings:fixedSettings}),201)).session;
      const soloPath="/api/account/sealed/"+solo.sessionId;
      const named=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,soloPath+"/drafts",{draft:{name:"Corp · Sealed · 28.12.26 · 12345678",side:"corp",cards:[]}}),201)).session;
      expect(named.drafts[0]?.deck.name).toContain("Corp · Sealed");
      const saved=await loadView(f,f.owner,soloPath);
      expect(saved.drafts).toEqual(named.drafts);
      const cancelled=await build(f,f.owner,soloPath,{action:"cancel"});
      expect(cancelled.build?.state).toBe("cancelled");
      expect((await f.json<{sessions:SealedSessionView[]}>(await f.call(f.owner,"/api/account/sealed"),200)).sessions).toEqual([]);
      const proposal=(await f.json<{proposal:SealedPvpProposalView}>(await f.call(f.owner,"/api/account/sealed/proposals",{requestId:"s15-invitation-withdraw",recipe:recipeFor(fixedSettings),initialSide:"corp",buildSettings:fixedSettings}),201)).proposal;
      await f.json(await f.call(f.owner,"/api/account/sealed/proposals/"+proposal.proposalId+"/withdraw",{}),200);
      expect((await f.json<{proposals:SealedPvpProposalView[]}>(await f.call(f.owner,"/api/account/sealed/proposals"),200)).proposals).toEqual([]);
      expect((await f.json<{sessions:SealedSessionView[]}>(await f.call(f.owner,"/api/account/sealed"),200)).sessions).toEqual([]);
      const invite=(await f.json<{proposal:SealedPvpProposalView}>(await f.call(f.owner,"/api/account/sealed/proposals",{requestId:"s15-pvp-cancel",recipe:recipeFor(swapSettings),initialSide:"corp",buildSettings:swapSettings}),201)).proposal;
      const guest=(await f.json<{session:SealedSessionView}>(await f.call(f.guest,"/api/account/sealed/proposals/"+invite.proposalId+"/accept",{recipe:recipeFor(swapSettings),initialSide:"corp",buildSettings:swapSettings}),201)).session;
      const path="/api/account/sealed/"+guest.sessionId;
      const begun=await beginJoint(f,path);
      const deadline=begun.owner.build?.deadlineAt;
      f.advance(1000);
      expect((await loadView(f,f.owner,path)).build?.deadlineAt).toBe(deadline);
      const requested=await build(f,f.owner,path,{action:"cancel"});
      expect(requested.build).toMatchObject({state:"building",ownCancelRequested:true,deadlineAt:deadline});
      const offered=await loadView(f,f.guest,path);
      expect(offered.build).toMatchObject({state:"building",opponentCancelRequested:true,deadlineAt:deadline});
      expect(offered.build?.ownCancelRequested).toBeUndefined();
      expect((await f.json<{sessions:SealedSessionView[]}>(await f.call(f.owner,"/api/account/sealed"),200)).sessions).toHaveLength(1);
      const ended=await build(f,f.guest,path,{action:"cancel"});
      expect(ended.build).toMatchObject({state:"cancelled",poolVisible:false});
      for(const actor of [f.owner,f.guest]) expect((await f.json<{sessions:SealedSessionView[]}>(await f.call(actor,"/api/account/sealed"),200)).sessions).toEqual([]);
      expect(await f.storage.list()).toEqual([]);
    }finally{await f.close();}
  },25000);
  it("synchronizes initial deck construction, resolves the clock with mutual extension and runs a two-game side swap",async()=>{
    const f=await fixture();
    let phase="deal";
    try{
      const dealt=await deal(f,swapSettings,"s5-two-sync");
      const path=dealt.path;
      let {owner,guest}=dealt;
      expect(owner.build?.poolVisible).toBe(false);
      expect(guest.build?.poolVisible).toBe(false);
      expect(owner.possession).toHaveLength(0);
      expect(guest.possession).toHaveLength(0);
      phase="joint initial begin";
      ({owner,guest}=await beginJoint(f,path));
      expect(owner.build?.poolVisible).toBe(true);
      expect(guest.build?.poolVisible).toBe(true);
      expect(owner.requiredSides.slice().sort()).toEqual(["corp","runner"]);
      expect(guest.requiredSides.slice().sort()).toEqual(["corp","runner"]);
      const deadline=f.now()+30*60000;
      expect(owner.build?.deadlineAt).toBe(new Date(deadline).toISOString());
      expect(guest.build?.deadlineAt).toBe(owner.build?.deadlineAt);
      phase="selected drafts and exact expiry";
      const all={
        owner: {} as Record<Side,Awaited<ReturnType<typeof draftFor>>>,
        guest: {} as Record<Side,Awaited<ReturnType<typeof draftFor>>>,
      };
      for(const side of ["corp","runner"] as const){
        all.owner[side]=await draftFor(f,f.owner,path,owner,side);
        owner=await build(f,f.owner,path,{
          action:"select",draftId:all.owner[side].draft.draftId,expectedVersion:all.owner[side].draft.version,
        });
        all.guest[side]=await draftFor(f,f.guest,path,guest,side);
        guest=all.guest[side].view;
        if(side==="runner")guest=await build(f,f.guest,path,{
          action:"select",draftId:all.guest[side].draft.draftId,expectedVersion:all.guest[side].draft.version,
        });
      }
      f.advance(30*60000-1);
      expect((await loadView(f,f.guest,path)).build?.deadlineAt).toBe(new Date(deadline).toISOString());
      f.advance(1);
      guest=await loadView(f,f.guest,path);
      expect(guest.build?.state).toBe("expired");
      expect(guest.status).not.toBe("registered");
      owner=await loadView(f,f.owner,path);
      expect((await f.call(f.guest,"/api/matches",firstStartBody(guest,"not-a-real-ready",swapSettings))).status).toBeGreaterThanOrEqual(400);
      expect(await f.storage.list()).toHaveLength(0);

      phase="mutual extension";
      owner=await build(f,f.owner,path,{action:"extend",minutes:15});
      expect(owner.build?.state).toBe("expired");
      guest=await build(f,f.guest,path,{action:"extend",minutes:15});
      const extended=f.now()+15*60000;
      expect(guest.build?.deadlineAt).toBe(new Date(extended).toISOString());
      guest=await build(f,f.guest,path,{
        action:"select",draftId:all.guest.corp.draft.draftId,expectedVersion:all.guest.corp.draft.version,
      });
      f.advance(15*60000);
      owner=await loadView(f,f.owner,path);
      guest=await loadView(f,f.guest,path);
      expect(owner.status).toBe("registered");
      expect(guest.status).toBe("registered");

      phase="native first game";
      const one=await startInitial(f,owner,guest,swapSettings);
      expect(one.owner.response.side).toBe("corp");
      expect(one.guest.response.side).toBe("runner");
      expect(one.initial.match.series).toMatchObject({gameNumber:1,gamesPlanned:2,mode:"two_game_side_swap"});
      assertNativeDeck(one,owner,guest,{owner:all.owner.corp.cards,guest:all.guest.runner.cards});
      expect((await f.call(f.owner,path+"/drafts",{draft:{name:"forged active draft",side:"corp",cards:all.owner.corp.cards}})).status).toBeGreaterThanOrEqual(400);
      const endedOne=await finishNative(f,one);
      expect(endedOne.match.series).toMatchObject({status:"between_games",gameNumber:1});
      expect(endedOne.match.series?.results).toHaveLength(1);
      expect((await f.call(f.owner,"/api/matches/"+one.matchId+"/series-next",{
        side:one.owner.response.side,sessionToken:one.owner.response.sessionToken,
      })).status).toBeGreaterThanOrEqual(400);

      phase="joint successor";
      const ownerBetween=await loadView(f,f.owner,path),guestBetween=await loadView(f,f.guest,path);
      expect(ownerBetween.possession).toEqual(owner.possession);
      expect(guestBetween.possession).toEqual(guest.possession);
      const two=await nextGame(f,path,one,2,true);
      expect(two.owner.response.side).toBe("runner");
      expect(two.guest.response.side).toBe("corp");
      assertNativeDeck(two,owner,guest,{owner:all.owner.runner.cards,guest:all.guest.corp.cards});
      const endedTwo=await finishNative(f,two,"owner");
      expect(endedTwo.match.series).toMatchObject({status:"finished",gameNumber:2});
      expect(endedTwo.match.series?.results).toHaveLength(2);
      assertPastRecord(endedOne,(await f.storage.load(one.matchId))!);
      expect(await f.sessionCount()).toBe(1);
      expect(await f.storage.list()).toHaveLength(2);
      assertNoSealedPerformance(f);
    }catch(error){throw new Error("S5 two-series phase "+phase,{cause:error});}
    finally{await f.close();}
  },25_000);

  it("reuses fixed decks for a repeated two-game series without allocating a second pool",async()=>{
    const f=await fixture();
    try{
      const {path,owner:initialOwner,guest:initialGuest}=await deal(f,fixedSettings,"s5-fixed-repeat");
      const owner=await registerAll(f,f.owner,path,initialOwner),guest=await registerAll(f,f.guest,path,initialGuest);
      const one=await startInitial(f,owner,guest,fixedSettings);
      expect(one.initial.match.series).toMatchObject({mode:"fixed_pairing_repeat",gamesPlanned:2});
      assertNativeDeck(one,owner,guest);
      const endedOne=await finishNative(f,one);
      const two=await nextGame(f,path,one,2);
      expect(two.owner.response.side).toBe(one.owner.response.side);
      expect(two.guest.response.side).toBe(one.guest.response.side);
      for(const side of ["corp","runner"] as const)
        expect(two.initial.privateSealedSolo?.[side].deckHash).toBe(one.initial.privateSealedSolo?.[side].deckHash);
      assertNativeDeck(two,owner,guest);
      const endedTwo=await finishNative(f,two);
      expect(endedTwo.match.series).toMatchObject({status:"finished"});
      expect(endedTwo.match.series?.results).toHaveLength(2);
      assertPastRecord(endedOne,(await f.storage.load(one.matchId))!);
      expect(await f.sessionCount()).toBe(1);
      expect(await f.storage.list()).toHaveLength(2);
      assertNoSealedPerformance(f);
    }finally{await f.close();}
  },25_000);

  it("plays four native side-swap games, changes only the next deck, preserves an agreed offline intermission over restart, and uses the agreed fallback",async()=>{
    const f=await fixture();
    let phase="initial build";
    try{
      const dealt=await deal(f,fourSettings,"s5-four-with-deck-change");
      const path=dealt.path;
      await beginJoint(f,path);
      const owner=await registerAll(f,f.owner,path,await loadView(f,f.owner,path));
      const guest=await registerAll(f,f.guest,path,await loadView(f,f.guest,path));
      const one=await startInitial(f,owner,guest,fourSettings);
      expect(one.initial.match.series).toMatchObject({mode:"two_game_side_swap",gameNumber:1,gamesPlanned:4});
      const endedOne=await finishNative(f,one);

      phase="next-side-only build and deliberate postpone";
      let ownerBetween=await loadView(f,f.owner,path);
      let guestBetween=await loadView(f,f.guest,path);
      expect(ownerBetween.build).toMatchObject({phase:"between",previousMatchId:one.matchId,nextSide:"runner"});
      expect(guestBetween.build).toMatchObject({phase:"between",previousMatchId:one.matchId,nextSide:"corp"});
      guestBetween=(await beginJoint(f,path,one.matchId)).guest;
      ownerBetween=await loadView(f,f.owner,path);
      expect(ownerBetween.build?.deadlineAt).toBe(new Date(f.now()+10*60000).toISOString());
      expect(guestBetween.build?.deadlineAt).toBe(ownerBetween.build?.deadlineAt);
      expect((await f.call(f.owner,path+"/drafts",{
        draft:{name:"Wrong-next-side",side:"corp",cards:ownDeck(ownerBetween,"corp")},
      })).status).toBeGreaterThanOrEqual(400);
      ownerBetween=await build(f,f.owner,path,{action:"postpone"});
      expect(ownerBetween.build?.postponed).not.toBe(true);
      guestBetween=await build(f,f.guest,path,{action:"postpone"});
      ownerBetween=await loadView(f,f.owner,path);
      expect(ownerBetween.build?.postponed).toBe(true);
      expect(guestBetween.build?.postponed).toBe(true);
      expect(ownerBetween.build?.deadlineAt).toBeUndefined();
      expect(guestBetween.build?.deadlineAt).toBeUndefined();

      // The confirmed asynchronous intermission survives both disconnections
      // beyond the previous five-minute automatic series-abandonment window.
      phase="six minutes offline and restart";
      await f.disconnectAll();
      f.advance(6*60000);
      await f.restart();
      const persistedOne=(await f.storage.load(one.matchId))!;
      expect(persistedOne.match.series?.status).toBe("between_games");
      assertPastRecord(endedOne,persistedOne);
      ownerBetween=await loadView(f,f.owner,path);
      guestBetween=await loadView(f,f.guest,path);
      expect(ownerBetween.build?.postponed).toBe(true);
      expect(guestBetween.build?.postponed).toBe(true);
      expect(ownerBetween.possession).toEqual(owner.possession);
      expect(guestBetween.possession).toEqual(guest.possession);
      expect(ownerBetween.poolId).toBe(owner.poolId);
      expect(guestBetween.poolId).toBe(guest.poolId);

      phase="alternative next deck and native second game";
      const changed=await draftFor(f,f.owner,path,ownerBetween,"runner",true);
      expect(changed.cards).not.toEqual(ownDeck(owner,"runner"));
      ownerBetween=await registerFor(f,f.owner,path,changed.draft);
      const oldGuestDraft=guest.drafts.find(d=>d.deck.side==="corp")!;
      guestBetween=await registerFor(f,f.guest,path,oldGuestDraft);
      expect(ownerBetween.build?.ownReady).toBe(true);
      expect(guestBetween.build?.ownReady).toBe(true);
      const two=await nextGame(f,path,one,2,true);
      expect(two.owner.response.side).toBe("runner");
      expect(two.guest.response.side).toBe("corp");
      assertNativeDeck(two,owner,guest,{owner:changed.cards,guest:ownDeck(guest,"corp")});
      const endedTwo=await finishNative(f,two,"owner");
      assertPastRecord(persistedOne,(await f.storage.load(one.matchId))!);

      phase="third game via agreed same-side fallback at exact clock deadline";
      ownerBetween=await loadView(f,f.owner,path);
      expect(ownerBetween.build?.nextSide).toBe("corp");
      guestBetween=(await beginJoint(f,path,two.matchId)).guest;
      const roundThreeDeadline=f.now()+10*60000;
      expect(guestBetween.build?.deadlineAt).toBe(new Date(roundThreeDeadline).toISOString());
      f.advance(10*60000-1);
      expect((await loadView(f,f.guest,path)).build?.ownReady).toBe(false);
      f.advance(1);
      ownerBetween=await loadView(f,f.owner,path);
      guestBetween=await loadView(f,f.guest,path);
      expect(ownerBetween.build?.state).toBe("frozen");
      expect(guestBetween.build?.state).toBe("frozen");
      const three=await nextGame(f,path,two,3);
      expect(three.owner.response.side).toBe("corp");
      expect(three.guest.response.side).toBe("runner");
      expect(three.initial.privateSealedSolo?.corp.deckHash).toBe(one.initial.privateSealedSolo?.corp.deckHash);
      expect(three.initial.privateSealedSolo?.runner.deckHash).toBe(one.initial.privateSealedSolo?.runner.deckHash);
      assertNativeDeck(three,owner,guest);
      const endedThree=await finishNative(f,three);

      phase="fourth game fallback uses latest valid same-side registration";
      await loadView(f,f.owner,path);
      await beginJoint(f,path,three.matchId);
      f.advance(10*60000);
      ownerBetween=await loadView(f,f.owner,path);
      guestBetween=await loadView(f,f.guest,path);
      expect(ownerBetween.build?.state).toBe("frozen");
      expect(guestBetween.build?.state).toBe("frozen");
      const four=await nextGame(f,path,three,4,true);
      expect(four.owner.response.side).toBe("runner");
      expect(four.guest.response.side).toBe("corp");
      assertNativeDeck(four,owner,guest,{owner:changed.cards,guest:ownDeck(guest,"corp")});
      expect(four.initial.privateSealedSolo?.runner.deckHash).toBe(two.initial.privateSealedSolo?.runner.deckHash);
      const endedFour=await finishNative(f,four,"owner");
      expect(endedFour.match.series).toMatchObject({status:"finished",gameNumber:4,gamesPlanned:4});
      const completeResults=endedFour.match.series!.results;
      expect(completeResults).toHaveLength(4);
      expect(new Set(completeResults.map(r=>r.matchId)).size).toBe(4);
      for(const prior of [persistedOne,endedTwo,endedThree]){
        assertPastRecord(prior,(await f.storage.load(prior.match.matchId))!);
      }
      expect(await f.storage.list()).toHaveLength(4);
      expect(await f.sessionCount()).toBe(1);
      expect(f.sealed.encounters.count(f.owner.accountId,f.now()).used).toBe(0);
      expect(f.sealed.encounters.count(f.guest.accountId,f.now()).used).toBe(0);
      assertNoSealedPerformance(f);
    }catch(error){throw new Error("S5 four-series phase "+phase,{cause:error});}
    finally{await f.close();}
  },40_000);

  it("does not turn six minutes of ordinary offline intermission and a restart into a conscious postponement",async()=>{
    const f=await fixture();
    try{
      const dealt=await deal(f,fixedSettings,"s5-unpostponed");
      const owner=await registerAll(f,f.owner,dealt.path,dealt.owner);
      const guest=await registerAll(f,f.guest,dealt.path,dealt.guest);
      const game=await startInitial(f,owner,guest,fixedSettings);
      const ended=await finishNative(f,game);
      for(const seat of [game.owner,game.guest]){
        const closed=once(seat.socket.socket,"close");seat.socket.socket.close();await closed;
      }
      // Wait only for real server close processing, never for the wall-clock
      // five-minute interval. Advance the controlled server clock instead.
      let offline=(await f.storage.load(game.matchId))!;
      for(let i=0;i<30&&!offline.match.series?.offlineDeadline;i++){
        await new Promise(resolve=>setTimeout(resolve,10));
        offline=(await f.storage.load(game.matchId))!;
      }
      expect(offline.match.series?.offlineDeadline).toBeDefined();
      f.advance(6*60000);
      await f.restart();
      await f.service.checkSeriesPause(game.matchId);
      const expired=(await f.storage.load(game.matchId))!;
      expect(expired.match.series?.status).toBe("abandoned");
      expect(expired.match.series?.nextMatchId).toBeUndefined();
      assertPastRecord(ended,expired);
      expect(await f.storage.list()).toHaveLength(1);
      assertNoSealedPerformance(f);
    }finally{await f.close();}
  },25_000);

  it("retries a technically voided native solo side-swap game without consuming a result or changing its frozen decks",async()=>{
    const f=await fixture(5,true);
    try{
      const dealt=(await f.json<{session:SealedSessionView}>(await f.call(f.owner,"/api/account/sealed",{
        requestId:"s5-solo-technical-repeat",recipe:recipeFor(swapSettings),initialSide:"runner",buildSettings:swapSettings,
      }),201)).session;
      const path="/api/account/sealed/"+dealt.sessionId;
      expect(dealt.build?.poolVisible).toBe(false);
      const begun=await build(f,f.owner,path,{action:"begin"});
      expect(begun.build?.deadlineAt).toBe(new Date(f.now()+30*60000).toISOString());
      const own=await registerAll(f,f.owner,path,begun);
      const created=await f.json<{matchId:string;hostSide:Side;hostSessionToken:string}>(
        await f.call(f.owner,"/api/matches",{
          acquisitionMode:"sealed",sealedSessionId:own.sessionId,playMode:"human_vs_ai",hostSide:"runner",
          humanSide:"runner",corpAiVariant:"oldboy",aiPacingMode:"manual",isPublic:false,
          settings:{matchFormat:swapSettings.matchFormat,seriesGamesPlanned:2,rulesFormatId:"unlimited",cardPool:own.matchCardPool},
        }),201);
      const before=(await f.storage.load(created.matchId))!;
      const seat={matchId:created.matchId,side:created.hostSide,sessionToken:created.hostSessionToken};
      expect(before.match.series).toMatchObject({gameNumber:1,gamesPlanned:2,results:[]});
      const bootstrap=await f.service.bootstrap(seat.matchId,seat.side,seat.sessionToken);
      if("error" in bootstrap)throw Error(bootstrap.error.code);
      const choice=bootstrap.playerView.pendingChoice!;
      expect(choice.source).toBe("setup.mulligan");
      const offered=bootstrap.playerView.legalActions.find(a=>a.type==="resolve_choice")!;
      const keep=choice.options.find(o=>o.id==="keep")!;
      const human=await f.service.submitAction({
        ...seat,actionId:offered.actionId,selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[keep.id]},
        clientKnownMatchVersion:bootstrap.matchVersion,clientKnownStateVersion:bootstrap.playerView.stateVersion,
        idempotencyKey:"s5-solo-keep",
      });
      expect(human.ok).toBe(true);
      // The chooser throws a controlled technical failure at the actual native
      // decision boundary. No fabricated result or modified game state.
      const failed=await f.json<{ok:boolean;error?:{code:string}}>(await f.call(f.owner,"/api/matches/"+seat.matchId+"/ai-advance",{...seat,mode:"single_step"}),409);
      expect(failed).toMatchObject({ok:false,error:{code:"ai_decision_failed"}});
      await f.json(await f.call(f.owner,"/api/matches/"+seat.matchId+"/ai-void",{...seat,continueSeries:true}),200);
      const voided=(await f.storage.load(seat.matchId))!;
      expect(voided.match.status).toBe("cancelled");
      expect(voided.lifecycleResult?.reason).toBe("ai_failure");
      expect(voided.match.series).toMatchObject({status:"between_games",gameNumber:1,results:[]});
      expect(voided.resultSnapshot).toBeUndefined();
      const retry=await f.json<PrivateStart>(await f.call(f.owner,path+"/next",{}),201);
      const replay=(await f.storage.load(retry.matchId))!;
      expect(retry.matchId).not.toBe(seat.matchId);
      expect(retry.side).toBe("runner");
      expect(replay.match.series).toMatchObject({
        seriesId:before.match.series!.seriesId,gameNumber:1,gamesPlanned:2,results:[],previousMatchId:seat.matchId,
      });
      expect(replay.gameState.seed).not.toBe(before.gameState.seed);
      for(const side of ["corp","runner"] as const){
        expect(replay.privateSealedSolo?.[side].deckHash).toBe(before.privateSealedSolo?.[side].deckHash);
        expect(replay.privateSealedSolo?.[side].cards).toEqual(before.privateSealedSolo?.[side].cards);
      }
      expect(await f.storage.list()).toHaveLength(2);
      expect(await f.sessionCount()).toBe(1);
      expect((await loadView(f,f.owner,path)).poolId).toBe(own.poolId);
      expect((await f.storage.load(seat.matchId))?.match.series?.nextMatchId).toBe(retry.matchId);
      assertPastRecord(voided,(await f.storage.load(seat.matchId))!);
      assertNoSealedPerformance(f);
    }finally{await f.close();}
  },25_000);

});
