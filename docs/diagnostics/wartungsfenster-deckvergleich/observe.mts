import assert from "node:assert/strict";
import type { AiSimulationAppliedActionCapture as Capture } from "../../../packages/ai/src/simulation/ai-simulation-config";
import { RUNTIME_CARDS } from "../../../packages/ai/src/ai-hints";
const sides=["runner","corp"] as const;
type Side=typeof sides[number];
const cash=new Set([718,1224,690,727,728,1222,1238,1244,1227,1245,1239,726,1327,632,633,693,698,1233,1321]);
const agendaCash=1241;
const moneyAgendas=new Set([638,688,1241]);
const selected=new Set([...cash,1241,1323,1322,1326,1319,1321,722]);
const installZones=new Set(["rig","serverIce","serverRoot"]);
const setup=(s:Capture["stateBefore"])=>s.phase==="setup"||s.timingPoint.startsWith("setup.");
const tSource=(a:any,s:Capture["stateBefore"])=>s.cardInstances[a.source]??s.cardInstances[a.payload?.cardId];
const tFort=(a:any)=>a.payload?.serverId??a.payload?.targetServerId;
function safeReason(d:Capture["decision"]){
 const raw=JSON.stringify(d.decisionDebug?.whyNot??[])+d.reasonCode;
 return [
  "corp_score_protection_required",
  "corp_ice_install_has_no_executable_funded_or_project_bound_defense_route",
 ].filter(x=>raw.includes(x));
}
function fresh(){
 return {turns:0,completeTurns:0,plays:0,turnsWithoutProgress:0,supplyOnly:0,longestGap:0,
  netCredits:0,economicClicks:0,secondInstall:null as number|null,firstAccessOrAdvance:null as number|null,
  firstAgenda:null as number|null,tempo:null as number|null,installCount:0,firstAgendaInstall:null as number|null,
  firstAgendaOffer:null as number|null,firstAgendaAdvance:null as number|null,agendaDiscards:0,agendaFromArchives:0,
  endHandAgendas:0,archiveAccess:0,gainWithAgenda10:0,threeGainWithAgenda10:0,threeGainWithSameFortIce:0,
  noMatchingIceAlternative:0,matchingIceAlternative:0,missingProtectionReasons:0,
  newRemoteAgenda:0,existingRemoteAgenda:0,gainBeatsProtection:0,bankUnassignedPositive:0,
  bankAttributedPositive:0,bankExcludedPositive:0,bankDelta:0,agendaSensitivityCredits:0,agendaSensitivityClicks:0,
  bankPositive:0,creditChecks:0,cards:{} as Record<number,Record<string,number>>,
  earlyComplete:0,earlyProgress:0,lateComplete:0,lateProgress:0,
  prometheusWear:0,prometheusDoubleWear:0,prometheusPumpCredits:0,prometheusBreaks:0,
  prometheusFullCompleted:0,prometheusPartialCompleted:0,prometheusFullWithoutCompletion:0};
}
export function observer(){
 const data={runner:fresh(),corp:fresh()};
 const gap={runner:0,corp:0};
 type Turn={serial:number; ordinal:number; progressed:boolean; actions:string[]; triple:boolean; protective:boolean};
 let turn:Turn|undefined,turnSide:Side|undefined;
 let spendOrigin:Partial<Record<Side,number>>={};
 let lastBalances:Record<Side,number>|undefined;
 const initialBalances={runner:0,corp:0};
 const installs={runner:new Set<string>(),corp:new Set<string>()};

 let observations=0;
 function add(s:Side,id:number|undefined,k:string,value=1){
  if(id===undefined || !selected.has(id))return;
  const rec=data[s].cards[id]??={};
  rec[k]=(rec[k]??0)+value;
 }
 function begin(side:Side,serial:number) {
  turnSide=side;turn={serial,ordinal:++data[side].turns,progressed:false,actions:[],triple:false,protective:false};
 }
 function complete(side:Side,t:Turn) {
  const d=data[side];d.completeTurns++;
  if(!t.progressed){d.turnsWithoutProgress++;d.longestGap=Math.max(d.longestGap,++gap[side]);}
  else gap[side]=0;
  if(t.actions.length>0&&t.actions.every(a=>a==="gain_credit"||a==="draw_card")) d.supplyOnly++;
  if(t.ordinal<=5){d.earlyComplete++;d.earlyProgress+=Number(t.progressed);}
  if(t.ordinal>5&&t.ordinal<=10){d.lateComplete++;d.lateProgress+=Number(t.progressed);}
  if(t.triple&&t.actions.join(",")==="gain_credit,gain_credit,gain_credit"){
   d.threeGainWithAgenda10++; if(t.protective)d.threeGainWithSameFortIce++;
  }
 }
 function capture({ stateBefore:b,stateAfter:a,side,legalAction:l,input,decision}:Capture){
  if(setup(b))return;
  observations++;
  assert(Number.isSafeInteger(b.turnSerial), "missing turn serial");
  if(!turn)begin(b.activeSide,b.turnSerial!);
  assert(turn&&turnSide&&turn.serial===b.turnSerial,"turn discontinuity");
  const source=tSource(l,b);
  const event=a.eventLog.at(-1)?.publicPayload;
  const credited=event?.sourceDefinitionId;
  const cardType=(id:number|undefined)=>id===undefined?undefined:RUNTIME_CARDS[id]?.type;
  const completedAction=side===turnSide;
  const clicks=l.costs.reduce((n,c)=>n+(c.clicks??0),0);
  const d=data[side];
  const direct=["install_card","play_event","play_operation"];
  const prevHand=(s:Side)=>s==="runner"?b.runner.grip:b.corp.hq;
  const nextHand=(s:Side)=>s==="runner"?a.runner.grip:a.corp.hq;
  if(completedAction&&direct.includes(l.type))d.plays++;
  if(completedAction&&(clicks>0 || l.type==="gain_credit" || l.type==="draw_card"))turn.actions.push(l.type);
  if(l.type!=="resolve_choice"&&l.type!=="select_option"&&l.type!=="select_cards"&&l.type!=="done") spendOrigin[side]=source?.definitionId;
  const isContinuation=/choice|select_|payment|^done$/.test(l.type);
  const economySource=source?.definitionId ?? credited ?? (isContinuation?spendOrigin[side]:undefined);
  const hasEconomy=cash.has(economySource??-1)||(economySource===agendaCash&&l.type!=="score_agenda"&&l.type!=="install_card"&&l.type!=="advance_card");
  if(hasEconomy||l.type==="gain_credit") d.economicClicks+=clicks||Number(l.type==="gain_credit");
  if(moneyAgendas.has(economySource??-1)&&!hasEconomy)d.agendaSensitivityClicks+=clicks;
  const bankReceipts=typeof event?.runnerCentralRunCreditBanksPaidJson==="string"
   ? JSON.parse(event.runnerCentralRunCreditBanksPaidJson) as Array<{sourceDefinitionId:number;amount:number}> : [];
  const bankCash=bankReceipts.filter(r=>r.sourceDefinitionId===1327).reduce((n,r)=>n+r.amount,0);
  for(const s of sides){
   const z=data[s];if(!lastBalances)initialBalances[s]=b[s].credits;
   else assert.equal(b[s].credits,lastBalances[s],"liquid credits discontinuity");
   z.creditChecks++;
   const delta=a[s].credits-b[s].credits;
   z.bankDelta+=delta;
   const reported=event?.creditChanges?.find(x=>x.side===s);
   if(reported) assert.equal(reported.after-reported.before,delta,"credit event balance");
   const eventMatches=credited!==undefined&&cash.has(credited)&&((RUNTIME_CARDS[credited]?.side===s));
   const attributed=(s===side&&(hasEconomy||l.type==="gain_credit"))||eventMatches;
   const bank=s==="runner"?bankCash:0;
   if(attributed)z.netCredits+=delta;
   else if(bank)z.netCredits+=bank;
   if(bank) add(s,1327,"credited",bank);
   if(s===side&&moneyAgendas.has(economySource??-1)&&!hasEconomy)z.agendaSensitivityCredits+=delta;
   if(delta>0){
    z.bankPositive+=delta;
    if(attributed || bank)z.bankAttributedPositive+=delta;
    else if(credited!==undefined||source||["score_agenda","gain_credit","jack_out","continue_run","draw_card"].includes(l.type))z.bankExcludedPositive+=delta;
    else z.bankUnassignedPositive+=delta;
   }
   for(const id of nextHand(s)) if(!prevHand(s).includes(id)) add(s,a.cardInstances[id]?.definitionId,"enteredHand");
   for(const id of new Set(input.legalActions.flatMap(o=>s===side&&direct.includes(o.type)?[tSource(o,b)?.definitionId]:[])))add(s,id,"offeredDirectWindows");
   const beforeSet=s==="runner"?b.runner.scoreArea:b.corp.scoreArea;
   const afterSet=s==="runner"?a.runner.scoreArea:a.corp.scoreArea;
   if(s===turnSide&&afterSet.some(id=>!beforeSet.includes(id))){
    turn.progressed=true;
    if(l.type==="access_card"||l.type==="steal_agenda"||l.type==="score_agenda")z.firstAgenda??=z.turns;
   }
   for(const x of Object.values(a.cardInstances)){
    if(x.controller!==s||!installZones.has(x.zone.zone))continue;
    const p=b.cardInstances[x.instanceId];
    if(p&&installZones.has(p.zone.zone)&&p.installedAtTurnSerial===x.installedAtTurnSerial)continue;
    add(s,x.definitionId,installs[s].has(x.instanceId)?"reinstalled":"installed");
    installs[s].add(x.instanceId);
    if(s===turnSide){
     turn.progressed=true;
     if(++z.installCount===2)z.secondInstall=z.turns;
     if(s==="corp"&&cardType(x.definitionId)==="agenda"){
      z.firstAgendaInstall??=z.turns;
      if(x.zone.zone==="serverRoot"){
       if(b.corp.servers.some(y=>y.id===x.zone.serverId))z.existingRemoteAgenda++;else z.newRemoteAgenda++;
      }
     }
    }
   }
  }
  lastBalances={runner:a.runner.credits,corp:a.corp.credits};
  if(side==="runner"&&completedAction&&l.type==="access_card"){
   d.firstAccessOrAdvance??=d.turns;turn.progressed=true;
   if(b.run?.serverId==="archives") d.archiveAccess++;
  }
  if(completedAction&&side==="corp"){
   if(Object.values(a.cardInstances).some(x=>x.controller==="corp"&&cardType(x.definitionId)==="agenda"&&x.advancementCounters>(b.cardInstances[x.instanceId]?.advancementCounters??0))){
    d.firstAgendaAdvance??=d.turns;
    if(l.type==="advance_card") d.firstAccessOrAdvance??=d.turns;
    turn.progressed=true;
   }
   const options=input.legalActions.filter(o=>o.type==="install_card");
   const agendas=options.filter(o=>cardType(tSource(o,b)?.definitionId)==="agenda");
   const ice=options.filter(o=>cardType(tSource(o,b)?.definitionId)==="ice");
   if(agendas.length)d.firstAgendaOffer??=d.turns;
   if(agendas.length&&b.corp.credits>=10&&l.type==="gain_credit"){
    d.gainWithAgenda10++;
    const same=agendas.some(o=>tFort(o)!==undefined&&ice.some(i=>tFort(i)===tFort(o)));
    const reasons=safeReason(decision);
    if(same)d.matchingIceAlternative++;else d.noMatchingIceAlternative++;
    if(reasons.length)d.missingProtectionReasons++;
    if(same&&reasons.length)d.gainBeatsProtection++;
    if(b.corp.clicks===3&&turn.actions.length===1){turn.triple=true;turn.protective=same&&reasons.length>0;}
   }
  }
  data.corp.agendaDiscards+=b.corp.hq.filter(id=>!b.corp.archives.includes(id)&&a.corp.archives.includes(id)&&cardType(b.cardInstances[id]?.definitionId)==="agenda"&&l.type.includes("discard")).length;
  data.corp.agendaFromArchives+=a.runner.scoreArea.filter(id=>!b.runner.scoreArea.includes(id)&&b.corp.archives.includes(id)).length;
  data.corp.endHandAgendas=a.corp.hq.filter(id=>cardType(a.cardInstances[id]?.definitionId)==="agenda").length;
  add(side,source?.definitionId,"chosen");
  if(credited!==undefined&&cash.has(credited)&&a[side].credits>b[side].credits)add(side,credited,"credited",a[side].credits-b[side].credits);
  if(source?.definitionId===1322){
   if(l.type.includes("strength")||l.type==="pump_icebreaker")d.prometheusPumpCredits+=Math.max(0,b.runner.credits-a.runner.credits);
   if(l.type.includes("break"))d.prometheusBreaks++;
  }
  for(const x of Object.values(a.cardInstances)) if(x.definitionId===1322){
   const delta=(x.counters?.strain??0)-(b.cardInstances[x.instanceId]?.counters?.strain??0);
   if(delta>0){data.runner.prometheusWear+=delta;
    if(Object.values(a.cardInstances).some(y=>RUNTIME_CARDS[y.definitionId]?.type==="ice"&&(y.counters?.strain??0)>(b.cardInstances[y.instanceId]?.counters?.strain??0)))data.runner.prometheusDoubleWear+=delta;
   }
  }
  const ice=b.run?.encounteredIceId;
  if(ice&&a.run?.encounteredIceId!==ice){
   const sources=Object.values(b.run?.breakerState?.brokenSubroutineBreakerByIndex??{});
   const prometheus=sources.filter(id=>b.cardInstances[id??""]?.definitionId===1322);
   if(prometheus.length){
    const definition=RUNTIME_CARDS[b.cardInstances[ice]?.definitionId];
    const total=b.run?.encounterIceProfileCopy?.subroutines?.length ?? definition?.subroutines?.length;
    const full=total!==undefined&&total>0&&prometheus.length===total&&new Set(prometheus).size===1;
    const worn=prometheus.some(id=>(a.cardInstances[id??""]?.counters?.strain??0)>(b.cardInstances[id??""]?.counters?.strain??0));
    if(worn) data.runner.prometheusFullCompleted++;
    else if(full) data.runner.prometheusFullWithoutCompletion++;
    else if(total!==undefined)data.runner.prometheusPartialCompleted++;
   }
  }
  if(a.turnSerial!==b.turnSerial && !setup(a)) {
   complete(turnSide,turn);
   begin(a.activeSide,a.turnSerial!);
  }
 }
 function finish(){
  for(const s of sides){
   const x=data[s];
   assert.equal(x.bankDelta,(lastBalances?.[s]??initialBalances[s])-initialBalances[s]);
   assert.equal(x.bankPositive,x.bankAttributedPositive+x.bankExcludedPositive+x.bankUnassignedPositive);
   const build=x.secondInstall===null||x.firstAccessOrAdvance===null?Infinity:Math.max(x.secondInstall,x.firstAccessOrAdvance);
   const t=Math.min(build,x.firstAgenda??Infinity);x.tempo=Number.isFinite(t)?t:null;
  }
  return {data,observations};
 }
 return {capture,finish};
}
