/** Isolated case replays. Only aggregated, whitelisted facts are exported. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { games,key,plan,snapshots } from "./plan.mts";
import { RUNTIME_CARDS } from "../../../packages/ai/src/ai-hints";
import { simulateAiGame } from "../../../packages/ai/src/product-simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../../../packages/ai/src/simulation/ai-simulation-config";
const [dir,group,seed]=process.argv.slice(2);
const g=games.find(x=>x.group===group&&x.seed===seed&&x.corp==="ZZ");
assert(g,"expected a planned ZZ comparison");
const prior=JSON.parse(readFileSync(resolve(dir,`${g.group}_${g.pair}_${g.seed}.json`),"utf8"));
assert.equal(prior.key,key(g));assert.equal(prior.status,"valid");
const ss=snapshots();
const deckSnapshots={runner:ss.get(g.runner+"/"+g.runnerList),corp:ss.get(g.corp+"/"+g.corpList)};
function fort(l:Capture["legalAction"]){return l.payload?.serverId??l.payload?.targetServerId;}
function type(b:Capture["stateBefore"],l:Capture["legalAction"]){
 const c=b.cardInstances[l.source]??b.cardInstances[String(l.payload?.cardId??"")];
 return c?RUNTIME_CARDS[c.definitionId]?.type:null;
}
function category(x:unknown) {
 if(x==="new_remote"||x==="hq"||x==="rd"||x==="archives")return x;
 if(typeof x==="string"&&/^r[0-9]+$/.test(x))return "existing_remote";
 return "unbound";
}
let firstAgendaWindow:number|null=null,firstAgendaInstall:number|null=null,firstScore:number|null=null,firstAdvance:number|null=null;
const money={eligible:0,noAlignedIce:0,alignedIce:0,explicitlyExcludedIce:0,protectionReason:0,protectionAndRejected:0,
 agendaPressure:0,rdOpen:0};
const forts:Record<string,number>={};
let firstMoneyWindow:null|Record<string,number>=null;
let advances=0;
const result=simulateAiGame({...plan.config,deckSnapshots,seed,matchId:"selfplay:"+seed,
 diagnosticAppliedActionCapture({stateBefore:b,stateAfter:a,side,input,decision,legalAction:l,actionIndex}:Capture){
  if(side!=="corp"||b.timingPoint!=="corp_action.main")return;
  const installs=input.legalActions.filter(o=>o.type==="install_card");
  const agendas=installs.filter(o=>type(b,o)==="agenda");
  const ice=installs.filter(o=>type(b,o)==="ice");
  const matching=ice.filter(o=>fort(o)!==undefined&&agendas.some(q=>fort(q)===fort(o)));
  const alternatives=(decision.decisionDebug?.actionAlternatives??[]).filter(o=>matching.some(i=>i.actionId===o.actionId));
  const rejected=alternatives.filter(q=>q.excluded&&!q.selected);
  const proof=JSON.stringify([decision.reasonCode,decision.evidence,decision.decisionDebug?.whyNot,...alternatives.map(o=>o.whyNot)]);
  const reasons=["corp_score_protection_required","corp_ice_install_has_no_executable_funded_or_project_bound_defense_route"].filter(x=>proof.includes(x));
  if(agendas.length)firstAgendaWindow??=actionIndex;
  if(l.type==="install_card"&&type(b,l)==="agenda"){
   firstAgendaInstall??=actionIndex;const c=category(fort(l));forts[c]=(forts[c]??0)+1;
  }
  if(a.corp.scoreArea.some(id=>!b.corp.scoreArea.includes(id)))firstScore??=actionIndex;
  if(l.type==="advance_card"&&Object.values(a.cardInstances).some(x=>x.controller==="corp"&&RUNTIME_CARDS[x.definitionId]?.type==="agenda"&&x.advancementCounters>(b.cardInstances[x.instanceId]?.advancementCounters??0))){
   firstAdvance??=actionIndex;advances++;
  }
  if(l.type==="gain_credit"&&b.corp.credits>=10&&agendas.length){
   money.eligible++;if(matching.length)money.alignedIce++;else money.noAlignedIce++;
   if(rejected.length)money.explicitlyExcludedIce++;
   if(reasons.length)money.protectionReason++;
   if(reasons.length&&rejected.length)money.protectionAndRejected++;
   const hqAgenda=b.corp.hq.filter(id=>RUNTIME_CARDS[b.cardInstances[id].definitionId]?.type==="agenda").length;
   if(hqAgenda>=2)money.agendaPressure++;
   if(!b.corp.servers.find(s=>s.id==="rd")?.ice.length)money.rdOpen++;
   firstMoneyWindow??={actionIndex,credits:b.corp.credits,clicks:b.corp.clicks,agendaOffers:agendas.length,
    iceOffers:ice.length,alignedIceOffers:matching.length,explicitlyExcluded:rejected.length};
  }
 }
});
assert(result.replayOk);assert.equal(result.finalStateHash,prior.finalHash);assert.equal(result.actions,prior.actions);assert.equal(result.winner,prior.winner);
console.log(JSON.stringify({group,seed,winner:result.winner,points:result.finalAgendaPoints,actions:result.actions,
 milestones:{firstAgendaWindow,firstAgendaInstall,firstAdvance,firstScore},
 money,firstMoneyWindow,forts,advances},null,2));
