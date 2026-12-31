import { prepareHiddenScore,scoreWithHidden,hollowVictory,boltHole } from "../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";
import { createGameAfterSetup, getLegalActions } from "../index";
import { apply, applyChoices, applyChoice, MECHANIC_SMOKE_DECKS, moveCorpCardToHq, removeEverywhere, putCorpCardOnTopOfRd } from "./mechanic-smoke-fixtures";
import type { GameState, CardInstanceId } from "@netgrid/shared";
export type AgendaPurgeFixtureMode="mixed"|"duplicate"|"variants"|"nonIce"|"uninstallable"|"empty"|"agendaPoints"|"twoUses"|"twoReviews";
export function agendaPurgeFixture(mode:AgendaPurgeFixtureMode="mixed",twin=false) {
  const corpDeck={...MECHANIC_SMOKE_DECKS.globalModifiers.corp,id:"purge-chronicle",name:"Purge Chronicle",cards:[{id:428,quantity:2},{id:589,quantity:2},{id:590,quantity:1},{id:1019,quantity:1},{id:15,quantity:1},...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards]};
  let s=createGameAfterSetup({seed:"purge-chronicle",runnerDeck:MECHANIC_SMOKE_DECKS.globalModifiers.runner,corpDeck,agendaPointsToWin:7});
  s=apply(s,"corp",a=>a.type==="mandatory_draw");s.corp.credits=20;s.corp.clicks=20;s.corp.maxHandSize=100;s.runner.credits=0;s.poxCountersByServer={rd:2};
  const source=moveCorpCardToHq(s,428);
  s=apply(s,"corp",a=>a.type==="install_card"&&a.payload?.cardId===source&&a.payload?.serverId==="new_remote"&&a.payload?.placement==="root");
  for(let i=0;i<3;i++)s=apply(s,"corp",a=>a.type==="advance_card"&&a.payload?.cardId===source);
  let secondSource:CardInstanceId|undefined;
  if(mode==="twoUses"||mode==="twoReviews") {
    const twin=Object.values(s.cardInstances).find(c=>c.definitionId===428&&c.instanceId!==source)!;
    secondSource=twin.instanceId;removeEverywhere(s,secondSource);s.corp.hq.push(secondSource);s.cardInstances[secondSource]={...twin,zone:{side:"corp",zone:"hq"},faceup:false,rezzed:false};
    s=apply(s,"corp",a=>a.type==="install_card"&&a.payload?.cardId===secondSource&&a.payload?.serverId==="new_remote"&&a.payload?.placement==="root");
    for(let i=0;i<3;i++)s=apply(s,"corp",a=>a.type==="advance_card"&&a.payload?.cardId===secondSource);
  }
  const ids=mode==="mixed"||mode==="twoUses"?[589,590,596]:mode==="twoReviews"?[589,590,596,596,596]:mode==="duplicate"?[589,589,596]:mode==="variants"?[589,1019,596]:mode==="agendaPoints"?[589,15,596]:mode==="nonIce"?[596,596,596]:mode==="uninstallable"?[1019,596]:[];
  const revealedIds:CardInstanceId[]=[];
  for(const definition of ids){const card=Object.values(s.cardInstances).find(c=>c.definitionId===definition&&!revealedIds.includes(c.instanceId));if(!card)throw Error(`fixture definition ${definition}`);removeEverywhere(s,card.instanceId);s.cardInstances[card.instanceId]={...card,zone:{side:"corp",zone:"rd"},faceup:false,rezzed:false};revealedIds.push(card.instanceId);}
  // Controlled fixture only: move all cards outside the chosen prefix out of R&D for the two short stacks.
  if(mode==="empty"||mode==="uninstallable"||mode==="twoUses"||mode==="twoReviews") {const rest=[...s.corp.rd];for(const id of rest){removeEverywhere(s,id);s.corp.hq.push(id);s.cardInstances[id]={...s.cardInstances[id]!,zone:{side:"corp",zone:"hq"},faceup:false,rezzed:false};}}
  s.corp.rd.unshift(...revealedIds);if(mode==="uninstallable")s.corp.credits=0;
  const hidden=s.corp.rd[revealedIds.length];if(twin&&hidden){const other=s.corp.rd[revealedIds.length+1];if(other)[s.corp.rd[revealedIds.length],s.corp.rd[revealedIds.length+1]]=[other,hidden];}
  const initial=structuredClone(s);
  const scoreOffer=getLegalActions(s,"corp").find(a=>a.type==="score_agenda"&&a.payload?.cardId===source)!;
  const scored=apply(s,"corp",a=>a.actionId===scoreOffer.actionId);const states:GameState[]=[scored];
  let final=scored;
  if(scored.pendingChoice){final=applyChoice(scored,"runner","done");states.push(final);}
  if(final.pendingChoice){const selected=([0,1] as const).map(i=>final.pendingChoice!.options.find(o=>o.value===`${revealedIds[i]}|${i===0?"rd":"new_remote"}|${mode==="variants"&&i===1?"x_counters:2":"fixed"}`)!.id);final=applyChoices(final,"corp",selected);states.push(final);}
  if(secondSource){final=apply(final,"corp",a=>a.type==="score_agenda"&&a.payload?.cardId===secondSource);states.push(final);if(final.pendingChoice){final=applyChoice(final,"runner","done");states.push(final);}}
  return {initial,scored,states,final,source,secondSource,revealedIds,hidden,scoreOffer};
}

/** Independently established real deferred pass and Doom-hook paths. No mocked install/rez owner. */
export function agendaPurgeDeferredFixture(mode:"pass"|"prevent"|"doom"="pass") {
  const f=prepareHiddenScore(mode==="doom"?boltHole:hollowVictory,428,mode==="doom"?5:6), initial=f.state;
  initial.runner.credits=mode==="doom"?5:6;initial.corp.credits=20;initial.poxCountersByServer={rd:2};
  const trash=putCorpCardOnTopOfRd(initial,596),gate=putCorpCardOnTopOfRd(initial,590),barrier=putCorpCardOnTopOfRd(initial,589);
  if(mode==="doom")initial.purgeableRunnerVirusCounters={corp:{doom:30}};
  const scored=scoreWithHidden(initial,f.agenda), source=f.agenda, revealedIds=[barrier,gate,trash];
  const hidden=initial.corp.rd[revealedIds.length];
  const review=mode==="doom"?scored:applyChoice(scored,"runner",mode==="prevent"?`interrupt:${f.source}`:"pass");
  const states=[review];
  if(mode==="prevent")return {initial,scored,states,final:review,source,revealedIds,hidden};
  const targets=applyChoice(review,"runner","done");states.push(targets);
  const selected=[`${barrier}|rd|fixed`,`${gate}|new_remote|fixed`].map(value=>targets.pendingChoice!.options.find(o=>o.value===value)!.id);
  const final=applyChoices(targets,"corp",selected);states.push(final);
  return {initial,scored,states,final,source,revealedIds,hidden};
}
