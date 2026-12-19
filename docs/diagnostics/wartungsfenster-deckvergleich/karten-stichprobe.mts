/** Supplemental replay verification, not an additional trial or a replacement for recorded metrics. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { games,key,plan,snapshots } from "./plan.mts";
import { CARD_DEFINITIONS_BY_ID as CARDS } from "../../../packages/engine/src/index";
import { simulateAiGame } from "../../../packages/ai/src/product-simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../../../packages/ai/src/simulation/ai-simulation-config";
const [dir,seed]=process.argv.slice(2);
const g=games.find(x=>x.group==="D"&&x.seed===seed);
assert(g && (g.runner==="GF"||g.corp==="SW"));
const prior=JSON.parse(readFileSync(resolve(dir,`${g.group}_${g.pair}_${g.seed}.json`),"utf8"));
assert.equal(prior.key,key(g));assert.equal(prior.status,"valid");
const ss=snapshots();
const deckSnapshots={runner:ss.get(g.runner+"/"+g.runnerList),corp:ss.get(g.corp+"/"+g.corpList)};
const pump={actions:0,liquidCredits:0,onWornPrometheus:0,onWornLiquidCredits:0,afterDoubleWear:0};
const wear={fullMatched:0,fullNoBothMarkers:0,partialMatched:0,partialWithAnyMarker:0,unknownProfile:0};
const line={offered:0,paid:0,paidOnThreeTwo:0,paidOnThreeTwoHeavyIce:0,paidWithRezzedHeavyIce:0,liquidCredits:0,paidTargetProfiles:{} as Record<string,number>};
const economy={firstInstallAction:null as number|null,liquidBefore:null as number|null,liquidDelta:null as number|null,firstBreakAction:null as number|null};
const previouslyWorn=new Set<string>();
let visibleEncounter:{ice:string,total:number}|undefined;
const result=simulateAiGame({...plan.config,deckSnapshots,seed,matchId:"selfplay:"+seed,
 diagnosticAppliedActionCapture({stateBefore:b,stateAfter:a,side,input,legalAction:l,actionIndex}:Capture){
  const source=b.cardInstances[l.source]??b.cardInstances[String(l.payload?.breakerId??l.payload?.cardId??"")];
  const def=source?.definitionId;
  if(side==="runner"&&def===1322){
   if(l.type==="install_card" && economy.firstInstallAction===null){
    economy.firstInstallAction=actionIndex;economy.liquidBefore=b.runner.credits;economy.liquidDelta=a.runner.credits-b.runner.credits;
   }
   if(l.type==="break_subroutine") economy.firstBreakAction??=actionIndex;
   if(l.type==="pump_breaker"){
    const spend=Math.max(0,b.runner.credits-a.runner.credits);
    pump.actions++;pump.liquidCredits+=spend;
    if((source.counters?.strain??0)>0){pump.onWornPrometheus++;pump.onWornLiquidCredits+=spend;}
    if(previouslyWorn.has(source.instanceId))pump.afterDoubleWear++;
   }
  }
  const ice=b.run?.encounteredIceId;
  if(ice&&side==="runner"){
   const visible=input.playerView.opponent.servers?.flatMap(s=>s.ice).find(x=>x.instanceId===ice);
   const quoted=visible?.effectiveRunQuote?.subroutines?.length;
   if(quoted && quoted>0)visibleEncounter={ice,total:quoted};
  }
  if(ice&&a.run?.encounteredIceId!==ice){
   const sources=Object.values(b.run?.breakerState?.brokenSubroutineBreakerByIndex??{});
   const pro=sources.filter(id=>b.cardInstances[id??""]?.definitionId===1322);
   if(pro.length){
    const definition=CARDS[b.cardInstances[ice]?.definitionId];
    const total=b.run?.encounterIceProfileCopy?.subroutines?.length??(visibleEncounter?.ice===ice?visibleEncounter.total:undefined)??definition?.subroutines?.length;
    const sourceDelta=(id:string)=> (a.cardInstances[id]?.counters?.strain??0)-(b.cardInstances[id]?.counters?.strain??0);
    const anyProWear=pro.some(id=>id&&sourceDelta(id)>0);
    if(!total){
     wear.unknownProfile++;
     if(pro.length>0&&pro[0]&&pro.every(i=>i===pro[0])&&sourceDelta(pro[0])===1&&sourceDelta(ice)===1)
      previouslyWorn.add(pro[0]);
    }
    else if(pro.length===total&&new Set(pro).size===1){
     if(pro[0]&&sourceDelta(pro[0])===1&&sourceDelta(ice)===1){wear.fullMatched++;previouslyWorn.add(pro[0]);}
     else wear.fullNoBothMarkers++;
    } else if(anyProWear||sourceDelta(ice)>0)wear.partialWithAnyMarker++;
    else wear.partialMatched++;
   }
  }
  if(ice&&a.run?.encounteredIceId!==ice)visibleEncounter=undefined;
  const c=b.pendingChoice;
  if(side==="corp"&&c?.presentationKey==="normal_advance_reward"&&c.sourceCardDefinitionId===722&&a.pendingChoice?.choiceId!==c.choiceId){
   const option=c.options.find(o=>o.id==="pay");
   const id=String(option?.metadata?.targetCardInstanceId??"");
   const target=b.cardInstances[id];
   if(!target)return;
   line.offered++;
   if((a.cardInstances[id]?.advancementCounters??0)<=target.advancementCounters)return;
   line.paid++;line.liquidCredits+=Math.max(0,b.corp.credits-a.corp.credits);
   const targetDef=CARDS[target.definitionId];
   const profile=targetDef?.type==="agenda"?`${targetDef.advancementRequirement}/${targetDef.agendaPoints}`:(targetDef?.type??"unknown");
   line.paidTargetProfiles[profile]=(line.paidTargetProfiles[profile]??0)+1;
   if(targetDef?.type!=="agenda"||targetDef.advancementRequirement!==3||targetDef.agendaPoints!==2)return;
   line.paidOnThreeTwo++;
   const srv=b.corp.servers.find(s=>s.id===option?.metadata?.targetServerId);
   const heavy=(srv?.ice??[]).map(id=>b.cardInstances[id]).filter(x=>x&&(CARDS[x.definitionId]?.rezCost??0)>=5);
   if(heavy.length)line.paidOnThreeTwoHeavyIce++;
   if(heavy.some(x=>x.rezzed))line.paidWithRezzedHeavyIce++;
  }
 }
});
assert(result.replayOk);assert.equal(result.finalStateHash,prior.finalHash);assert.equal(result.actions,prior.actions);assert.equal(result.winner,prior.winner);
console.log(JSON.stringify({group:g.group,pair:g.pair,seed,actions:result.actions,winner:result.winner,pump,wear,line,economy},null,2));
