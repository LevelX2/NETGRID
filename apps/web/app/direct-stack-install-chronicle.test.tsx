import {listPublicCardViews} from "@netgrid/cards/server";
import {getLegalActions,getPlayerView,replayEvents,hashState} from "@netgrid/engine";
import {publicEventIdentity,readDirectStackInstallReceipt,type GameState,type PublicGameEvent} from "@netgrid/shared";
import {createTranslator} from "use-intl/core";
import {IntlProvider} from "use-intl/react";
import {renderToStaticMarkup} from "react-dom/server";
import {parseFragment,type DefaultTreeAdapterTypes} from "parse5";
import {expect,it} from "vitest";
import {fixture as recoverySetup,install as installRecovery,putInHeap,activation,submit,runnerDeck as recoveryRunnerDeck} from "../../../tests/cards/acquisition-removal/fixture";
import {runnerGripReturnFixture} from "../../../packages/engine/src/test-fixtures/runner-grip-return";
import {temporaryProgramInstall} from "../../../packages/engine/src/test-fixtures/temporary-program-install";
import {corpArchivesRecoveryFixture} from "../../../packages/engine/src/test-fixtures/corp-archives-recovery";
import {publicChronicleCardDefinitionIds} from "../features/chronicle/chronicle-public-card-ids";
import {directHeapRequiredRunFixture,directHeapInstallFixture,directHeapHostTargetPosition,directHeapSubtypePaymentPosition,heapActivationOffers,heapOfferMatches,heapActivationApply} from "../../../packages/engine/src/test-fixtures/direct-heap-install-fixtures";
import {directNormalInstallFixture} from "../../../packages/engine/src/test-fixtures/direct-stack-install-fixtures";
import {putCorpRootInRemote,putCorpIceOnServer} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {apply,offer,paid,pick,play,ready,search} from "../../../tests/chrysalid-matrix/recombinant-source-code/fixture";
import {ChroniclePanel} from "../features/chronicle/ChroniclePanel";
import {chronicleDeliveries} from "../features/chronicle/model/chronicle-deliveries";
import {chronicleSequencePresentation} from "../features/chronicle/model/sequence-presentation";
import {formatChronicleResultList} from "../features/chronicle/model/result-list";
import {formatChronicleEvent} from "../features/chronicle/model/event";
import {formatChronicleEffectItems} from "../features/chronicle/model/effects";
import type {ChronicleTranslate} from "../features/chronicle/model/types";
import {markupAttributes,markupElementTexts} from "../test-utils/markup";
import {projectEngineEventToPublicEvent} from "../../server/src/event-projection";
import {spectatorEvent} from "../../server/src/spectator-view";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages={de,en,fr},sides=["runner","corp","observer"] as const,modes=["simple","medium","full"] as const;
type Locale=keyof typeof messages;
type Side=typeof sides[number];
type Row={key:string,text:string,cardDefinitionIds:number[],pending?:true};
type D={event:PublicGameEvent,code:"invalid_part"|"invalid_receipt"|"duplicate_receipt"|"step_gap"|"missing_start"|"binding_mismatch"};
type L={title:string,rows:Row[],ordinal?:number};
const row=(key:string,text:string,ids:number[]=[],pending=false):Row=>({key,text,cardDefinitionIds:ids,...(pending&&{pending:true})});
function badges(html:string):string[]{
 const walk=(nodes:DefaultTreeAdapterTypes.ChildNode[]):string[]=>nodes.flatMap(node=>{
  if(!("tagName" in node))return [];
  const attr=(name:string)=>node.attrs.find(a=>a.name===name)?.value;
  return [...(attr("role")==="img"&&attr("tabindex")==="0"?[attr("aria-label")??"<unlabelled>"]:[]),...walk(node.childNodes)];
 });
 return walk(parseFragment(html).childNodes);
}
function project(state:GameState,initial:GameState,side:Side){
 return (side==="observer"?state.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(state,side).publicEvents)
  .filter(e=>e.stateVersionAfter>initial.stateVersion);
}
function ui(locale:Locale){
 const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
 const cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));
 const card=(id:number)=>cards[id]!.title;
 const badge=(n:number)=>t("actionUse.single",{start:n});
 const action=(n:number)=>({label:String(n),title:badge(n),clicks:1,start:n,end:n});
 const heading=(source:number,kind:"played"|"activated"|"source")=>t("resultList."+kind,{source:card(source)});
 const choiceHeading=(side:Side)=>t("event.choiceResolved",{subject:t(side==="runner"?"actor.you":"actor.runner")});
 const render=(events:PublicGameEvent[],side:Side,detailMode:typeof modes[number],catalog=cards)=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog} displayMode="text-card" detailMode={detailMode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
 const diagnosticText=(d:D)=>t(d.code==="step_gap"?"panel.sequenceGap":d.code==="missing_start"?"panel.sequenceStartMissing":"panel.sequenceInvalid",{eventId:d.event.eventId});
 function structured(events:PublicGameEvent[],expected:L[],diags:D[]){
  const p=chronicleSequencePresentation(events,cards,locale);
  expect(p.diagnostics).toEqual(diags.map(d=>({...publicEventIdentity(d.event),code:d.code})));
  expect([...p.resultLists.listsByAnchor.values()].flat().map(g=>{
   const item=formatChronicleResultList(g,cards,t);
   return {title:item.title,rows:item.resultLines??[],actionUse:item.actionUse};
  })).toEqual(expected.map(l=>({title:l.title,rows:l.rows,actionUse:l.ordinal===undefined?undefined:action(l.ordinal)})));
 }
 function panel(events:PublicGameEvent[],side:Side,rows:Row[],headings:string[],ordinals:number[],diags:D[],history?:"conflicting_delivery"|"ambiguous_history",replayed?:PublicGameEvent[]){
  for(const mode of modes){
   const html=render(events,side,mode);
   expect(markupElementTexts(html,"li",undefined,true)).toEqual(rows.map(r=>r.text));
   expect(markupElementTexts(html,"strong",undefined,true)).toEqual(headings);
   expect(badges(html)).toEqual(ordinals.map(badge));
   expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual(diags.map(d=>d.code));
   for(const d of diags)expect(markupElementTexts(html,"p",{name:"data-chronicle-diagnostic",value:d.code},true)).toEqual(diags.filter(x=>x.code===d.code).map(diagnosticText));
   expect(markupAttributes(html,"article","data-chronicle-diagnostic")).toEqual([]);
   expect(markupAttributes(html,"li","data-chronicle-diagnostic")).toEqual([]);
   expect(markupAttributes(html,"p","data-chronicle-error")).toEqual(history?[history]:[]);
   if(history)expect(markupElementTexts(html,"p",{name:"data-chronicle-error",value:history},true)).toEqual([t("panel.historyConflict")]);
   expect(html).not.toContain("synthetic private raw id");
   if(replayed)expect(render(replayed,side,mode)).toBe(html);
  }
 }
 const direct=(e:PublicGameEvent,side:Side,expected:L,diagnostic?:string)=>{const item=formatChronicleEvent(e,side,{translate:t,cardPresentationsById:cards,actionUse:action(9)});expect(item.title).toBe(expected.title);expect(item.resultLines??[]).toEqual(expected.rows);expect(item.diagnostic).toBe(diagnostic);expect(item.actionUse).toEqual(expected.ordinal===undefined?undefined:action(expected.ordinal));};
 const progress=(key:"directUninstall"|"searchOpen"|"directMemory"|"directTarget")=>row("direct:progress",t("resultList."+key),[],true);
 const returned=[row("direct:uninstalled",t("resultList.directReturned",{cards:[226,266].map(card).join(", ")}),[226,266]),row("direct:preShuffle",t("details.searchShuffled"))];
 const normalOpen=(source:number)=>[...(source===186?[row("direct:paid",t("resultList.paid",{amount:5}))]:[]),row("direct:trash",t("details.sourceTrashed",{source:card(source)}))];
 const result=(id:number|null,price:number,reserve?:readonly [number,number],target?:"hiddenIce"|"publicIce"|"subtype")=>[
  id===null?row("direct:progress",t("resultList.directUnavailable")):row("direct:progress",card(id)+" "+t("details.searchInstalled",{credits:price}),[id]),
  ...(target==="subtype"?[row("direct:target",t("details.installedProgramSubtype",{subtype:t("details.subtype_sentry")}))]:target?[row("direct:target",t("resultList.directTargetAt",{target:t("details.installedPosition",{server:t("server.rd"),area:"ice",position:1})+(target==="publicIce"?" ("+card(589)+")":"")}),target==="publicIce"?[589]:[])]:[]),
  ...(reserve?[row("direct:reserve",t("resultList.directReserve",{spent:reserve[0],returned:reserve[1]}))]:[]),row("direct:shuffle",t("details.searchShuffled")),
 ];
 const pay=(price:number)=>row("direct:localPayment",t("resultList.paid",{amount:price}));
 const reserve=(spent:number,returned:number)=>row("direct:localReserve",t("resultList.directReserve",{spent,returned}));
 return {cards,t,card,heading,choiceHeading,render,structured,panel,direct,progress,returned,normalOpen,result,pay,reserve};
}
type Phase="prepare"|"selection"|"memory"|"target"|"installed"|"unavailable";
type NativeCase={source:number,initial:GameState,states:GameState[],phases:Phase[],id:number|null,price:number,reserve?:readonly [number,number],target?:"hiddenIce"|"publicIce"|"subtype",mu?:number,ordinal?:number,heapGrant?:true};
function reserveCases():NativeCase[]{
 const ordinary=paid(),poor=search(ready({credits:0})),heap=search(ready({heapGrant:true})),mu=search(ready({installed:3,memory:2,hosted:true}));
 const openedMu=pick(mu.searched,[mu.expensive]);
 const base=(f:typeof poor,after:GameState,id:number|null,price:number,reserve:readonly [number,number]):NativeCase=>({source:1068,initial:f.s,states:[f.played,f.searched,after],phases:["prepare","selection",id===null?"unavailable":"installed"],id,price,reserve,ordinal:1});
 const cheap=pick(poor.searched,[poor.programs[1]!]),unavailable=pick(poor.searched,[poor.expensive]);
 expect(poor.s.runner.credits).toBe(0);expect(cheap.runner.credits).toBe(0);
 expect(cheap.runner.rig.programs).toContain(poor.programs[1]);expect(unavailable.runner.stack).toContain(poor.expensive);
 if(!heap.grant)throw Error("actual_heap_grant_required");
 expect(heap.played.specialZones?.removedFromGame).toContain(heap.source);
 const scenarios=[base(ordinary,ordinary.after,268,3,[2,0]),base(poor,unavailable,null,0,[0,2]),base(poor,cheap,266,0,[1,1]),{...base(heap,pick(heap.searched,[heap.expensive]),268,3,[2,0]),heapGrant:true as const}];
 scenarios.push({source:1068,initial:mu.s,states:[mu.played,mu.searched,openedMu,pick(openedMu,[mu.programs[2]!])],phases:["prepare","selection","memory","installed"],id:268,price:3,reserve:[2,0],mu:267,ordinal:1});
 for(const [id,kind,publicIce] of [[138,"hiddenIce",false],[138,"publicIce",true],[150,"subtype",false]] as const){
  const f=search(ready({credits:20,targetProgram:id,publicIce})),opened=pick(f.searched,[f.expensive]);
  const option=opened.pendingChoice!.options.find(o=>id===138?o.installIceId===f.ice:o.metadata?.delayedInstallSubtype==="sentry")!;
  const after=apply(opened,offer(opened,"runner",a=>a.type==="resolve_choice"),{choiceId:opened.pendingChoice!.choiceId,selectedOptionIds:[option.id]});
  scenarios.push({source:1068,initial:f.s,states:[f.played,f.searched,opened,after],phases:["prepare","selection","target","installed"],id,price:id===138?7:8,reserve:[2,0],target:kind,ordinal:1});
 }
 return scenarios;
}
const normalMemory=directNormalInstallFixture(186,false,true);
const nativeCases:NativeCase[]=[...reserveCases(),...([186,271] as const).map(source=>{
 const f=directNormalInstallFixture(source);return {source,initial:f.s,states:[f.opened,f.after],phases:["selection","installed"],id:226,price:2} satisfies NativeCase;
}),{source:186,initial:normalMemory.s,states:[normalMemory.opened,normalMemory.memoryOpened!,normalMemory.after],phases:["selection","memory","installed"],id:226,price:2,mu:267} satisfies NativeCase];
it.each(["de","en","fr"] as const)("direct Stack: full independent native phases, structured rows, headings, marks and replay (%s)",locale=>{
 const u=ui(locale);
 const noOffer=ready({installed:1});
 expect(getLegalActions(noOffer.s,"runner").some(a=>a.source===noOffer.source)).toBe(false);
 for(const c of nativeCases){
  const reserved=c.source===1068,head=u.heading(c.source,reserved?"played":"activated"),sourceHead=u.heading(c.source,"source");
  const prefix=reserved?u.returned:u.normalOpen(c.source),final=u.result(c.id,c.price,c.reserve,c.target);
  const localRows=(phase:Phase,at:number)=>phase==="prepare"?[u.progress("directUninstall")]:phase==="selection"?[...prefix,u.progress("searchOpen")]:phase==="memory"?[u.progress("directMemory")]:phase==="target"?[u.progress("directTarget")]:final;
  for(const [i,state] of c.states.entries()){
   const phase=c.phases[i]!,local=localRows(phase,i),full=phase==="prepare"||phase==="selection"?local:[...prefix,...local];
   expect(state.runner.clicks).toBe(c.initial.runner.clicks-(reserved?1:0));
   const replay=replayEvents(c.initial,state.eventLog.slice(c.initial.eventLog.length));expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(state));
   for(const side of sides){
    const events=project(state,c.initial,side),fromReplay=project(replay.state,c.initial,side);
    expect(fromReplay).toEqual(events);expect(events.map(e=>e.publicPayload.directStackInstallPhase)).toEqual(c.phases.slice(0,i+1));
    const list:L={title:head,rows:full,...(c.ordinal!==undefined&&{ordinal:c.ordinal})};
    u.structured(events,[list],[]);
    const muText=c.mu!==undefined&&phase==="installed"?u.t("details.muTrashed",{count:1,cards:u.card(c.mu)}):undefined;
    // The true Heap-grant removes the prep from the game as an independent
    // consequence of the actual first action; the direct owner does not claim it.
    const grantText=c.heapGrant?u.t("details.heapTopPrepPlayedAndRemoved",{source:u.card(1300)}):undefined;
    u.direct(events.at(-1)!,side,{title:i===0?head:sourceHead,rows:[...local,...(muText?[row("stackReveal:local",muText)]:[]),...(i===0&&grantText?[row("stackReveal:local",grantText,[1068])]:[])],...(i===0&&c.ordinal!==undefined&&{ordinal:c.ordinal})});
    u.panel(events,side,full,[...(muText?[muText]:[]),...(grantText?[grantText]:[]),head],c.ordinal===undefined?[]:[c.ordinal],[],undefined,fromReplay);
   }
  }
 }
 // Two distinct genuine activated sources on one native turn; no click
 // cost for either, independent exact order in structured and reverse
 // chronological presentation. None of the source badges is inherited.
 const f=directNormalInstallFixture(186,true),head=u.heading(186,"activated"),source=u.heading(186,"source");
 expect(f.after.runner.clicks).toBe(f.s.runner.clicks);
 const replay=replayEvents(f.s,f.after.eventLog.slice(f.s.eventLog.length));expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(f.after));
 const a=[...u.normalOpen(186),...u.result(226,2)],b=[...u.normalOpen(186),...u.result(266,1)];
 for(const side of sides){
  const events=project(f.after,f.s,side);expect(events.map(e=>e.publicPayload.directStackInstallPhase)).toEqual(["selection","installed","selection","installed"]);
  u.structured(events,[{title:head,rows:a},{title:head,rows:b}],[]);
  u.panel(events,side,[...b,...a],[head,head],[],[],undefined,project(replay.state,f.s,side));
  const cut=[events[1]!,events[3]!],diags:D[]=[{event:cut[0]!,code:"missing_start"},{event:cut[1]!,code:"step_gap"}];
  u.structured(cut,[{title:source,rows:u.result(226,2)},{title:source,rows:u.result(266,1)}],diags);
  u.panel(cut,side,[...u.result(266,1),...u.result(226,2)],[source,source],[],diags);
 }
},30_000);

// Synthetically prepared position, then native LegalActions/Choice, public receipts and replay.
it.each(["de","en","fr"] as const)("direct Stack: actual paid remote position 2 without concealed ICE identity (%s)",locale=>{
 const prepared=ready({credits:20,targetProgram:138});
 putCorpRootInRemote(prepared.s,594);
 putCorpIceOnServer(prepared.s,"r1",590);
 const hidden=putCorpIceOnServer(prepared.s,"r1",589);
 expect(prepared.s.corp.servers.find(s=>s.id==="r1")?.ice[1]).toBe(hidden);
 expect(prepared.s.cardInstances[hidden]!.rezzed).toBe(false);
 const f=search(prepared),opened=pick(f.searched,[f.expensive]);
 const option=opened.pendingChoice!.options.find(o=>o.installIceId===hidden)!;
 expect(option).toBeDefined();
 const after=apply(opened,offer(opened,"runner",a=>a.type==="resolve_choice"),{choiceId:opened.pendingChoice!.choiceId,selectedOptionIds:[option.id]});
 expect(after.runner.rig.programs).toContain(f.expensive);
 const replay=replayEvents(f.s,after.eventLog.slice(f.s.eventLog.length));
 expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(after));
 const u=ui(locale),head=u.heading(1068,"played"),source=u.heading(1068,"source");
 const target=row("direct:target",u.t("resultList.directTargetAt",{target:u.t("details.installedPosition",{server:`${u.t("server.remote")} 1`,area:"ice",position:2})}));
 const final=u.result(138,7,[2,0]);final.splice(1,0,target);
 for(const side of sides){
  const events=project(after,f.s,side),last=events.at(-1)!;
  const part=last.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="directStackInstall")!;
  const receipt=readDirectStackInstallReceipt(last,part);
  expect(receipt).toMatchObject({phase:"installed",definitionId:138,creditsPaid:7,target:{kind:"ice",serverId:"r1",position:2}});
  const binding=receipt?.phase==="installed"?receipt.target:undefined;
  expect(binding).toEqual({kind:"ice",serverId:"r1",position:2});
  expect(publicChronicleCardDefinitionIds(last)).not.toContain(589);
  const rows=[...u.returned,...final];
  u.structured(events,[{title:head,rows,ordinal:1}],[]);
  u.direct(last,side,{title:source,rows:final});
  u.panel(events,side,rows,[head],[1],[],undefined,project(replay.state,f.s,side));
  for(const mode of modes){
   const html=u.render(events,side,mode);
   expect(html).not.toContain(u.card(589));
   expect(html).not.toContain(hidden);
  }
 }
},30_000);

// Synthetically prepared position; all three following actions are native.
it.each(["de","en","fr"] as const)("direct Stack: actual second and third return with two distinct shuffles (%s)",locale=>{
 const f=ready({installed:3,credits:0}),[remaining,first,second]=f.programs as [string,string,string];
 expect(f.programs.map(id=>f.s.cardInstances[id]!.definitionId)).toEqual([226,266,267]);
 const opening=play(f.s,f.source);
 for(const id of f.programs){
  const option=opening.pendingChoice!.options.find(o=>o.id===`card_${id}`);
  expect(option).toBeDefined();expect(option!.selectable).not.toBe(false);
 }
 expect(opening.pendingChoice!.options.filter(o=>f.programs.some(id=>o.id===`card_${id}`))).toHaveLength(3);
 const selection=pick(opening,[first,second]);
 expect(selection.runner.rig.programs).toEqual([remaining]);
 expect(selection.runner.stack).toEqual(expect.arrayContaining([first,second]));
 expect(selection.randomCounter).toBeGreaterThan(opening.randomCounter);
 const candidate=selection.pendingChoice!.options.find(o=>o.id===`card_${first}`);
 expect(candidate).toBeDefined();expect(candidate!.selectable).not.toBe(false);
 const after=pick(selection,[first]);
 expect(after.runner.rig.programs).toEqual([remaining,first]);
 expect(after.runner.stack).toContain(second);expect(after.runner.stack).not.toContain(first);
 expect(after.randomCounter).toBeGreaterThan(selection.randomCounter);
 expect(after.runner.credits).toBe(0);expect(after.runner.clicks).toBe(f.s.runner.clicks-1);
 const replay=replayEvents(f.s,after.eventLog.slice(f.s.eventLog.length));
 expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(after));
 const u=ui(locale),head=u.heading(1068,"played"),source=u.heading(1068,"source");
 const returned=[row("direct:uninstalled",u.t("resultList.directReturned",{cards:[266,267].map(u.card).join(", ")}),[266,267]),row("direct:preShuffle",u.t("details.searchShuffled"))];
 const result=u.result(266,0,[1,1]),full=[...returned,...result];
 for(const side of sides){
  const events=project(after,f.s,side),[start,middle,last]=events as [PublicGameEvent,PublicGameEvent,PublicGameEvent];
  expect(events).toHaveLength(3);
  expect(readDirectStackInstallReceipt(middle,ownPart(middle))).toMatchObject({phase:"selection",uninstalledDefinitionIds:[266,267],preShuffled:true});
  expect(readDirectStackInstallReceipt(last,ownPart(last))).toMatchObject({phase:"installed",definitionId:266,creditsPaid:0,reserveSpent:1,reserveReturned:1});
  u.structured([start],[{title:head,rows:[u.progress("directUninstall")],ordinal:1}],[]);
  const pending=[...returned,u.progress("searchOpen")];
  u.structured([start,middle],[{title:head,rows:pending,ordinal:1}],[]);
  u.direct(middle,side,{title:source,rows:pending});
  u.panel([start,middle],side,pending,[head],[1],[]);
  u.structured(events,[{title:head,rows:full,ordinal:1}],[]);
  u.direct(last,side,{title:source,rows:result});
  u.panel(events,side,full,[head],[1],[],undefined,project(replay.state,f.s,side));
  // Controlled damaged primary binding only; local native return proof stays intact.
  const part=ownPart(middle),broken=mutate(middle,{chronicleParts:[{...part,originStateVersion:part.originStateVersion+1}]});
  const diags:D[]=[{event:broken,code:"invalid_receipt"}];
  u.structured([broken],[],diags);
  u.direct(broken,side,{title:u.t("panel.sequenceInvalid",{eventId:broken.eventId}),rows:returned},"direct-stack-install-invalid");
  u.panel([broken],side,returned,[u.choiceHeading(side)],[],diags);
 }
},30_000);

// Native actions from a synthetically prepared zero-credit position; the
// clipped deliveries below deliberately omit actual events, not recreate them.
it.each(["de","en","fr"] as const)("direct Stack: unaffordable third combination preserves only locally bound results (%s)",locale=>{
 const f=ready({installed:3,credits:0}),[remaining,first,second]=f.programs as [string,string,string];
 expect(f.programs.map(id=>f.s.cardInstances[id]!.definitionId)).toEqual([226,266,267]);
 expect(f.s.cardInstances[f.expensive]!.definitionId).toBe(268);
 const opening=play(f.s,f.source);
 for(const id of f.programs){const o=opening.pendingChoice!.options.find(o=>o.id===`card_${id}`);expect(o).toBeDefined();expect(o!.selectable).not.toBe(false);}
 const selection=pick(opening,[first,second]);
 expect(selection.runner.rig.programs).toEqual([remaining]);
 expect(selection.runner.stack).toEqual(expect.arrayContaining([first,second,f.expensive]));
 expect(selection.randomCounter).toBeGreaterThan(opening.randomCounter);
 const candidate=selection.pendingChoice!.options.find(o=>o.id===`card_${f.expensive}`);
 expect(candidate).toBeDefined();expect(candidate!.selectable).not.toBe(false);
 const after=pick(selection,[f.expensive]);
 expect(after.runner.rig.programs).toEqual([remaining]);
 expect(after.runner.stack).toEqual(expect.arrayContaining([first,second,f.expensive]));
 expect(after.runner.credits).toBe(0);expect(after.runner.clicks).toBe(f.s.runner.clicks-1);
 expect(after.randomCounter).toBeGreaterThan(selection.randomCounter);
 const replay=replayEvents(f.s,after.eventLog.slice(f.s.eventLog.length));
 expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(after));
 const u=ui(locale),head=u.heading(1068,"played"),source=u.heading(1068,"source");
 const returned=[row("direct:uninstalled",u.t("resultList.directReturned",{cards:[266,267].map(u.card).join(", ")}),[266,267]),row("direct:preShuffle",u.t("details.searchShuffled"))];
 const result=u.result(null,0,[0,2]),full=[...returned,...result],openRows=[u.progress("directUninstall")];
 for(const side of sides){
  const events=project(after,f.s,side),[start,middle,last]=events as [PublicGameEvent,PublicGameEvent,PublicGameEvent];
  expect(events).toHaveLength(3);
  expect(readDirectStackInstallReceipt(middle,ownPart(middle))).toMatchObject({phase:"selection",uninstalledDefinitionIds:[266,267],preShuffled:true});
  expect(readDirectStackInstallReceipt(last,ownPart(last))).toMatchObject({phase:"unavailable",reserveSpent:0,reserveReturned:2});
  expect(publicChronicleCardDefinitionIds(last)).not.toContain(268);
  const pending=[...returned,u.progress("searchOpen")];
  u.structured([start,middle],[{title:head,rows:pending,ordinal:1}],[]);
  u.direct(middle,side,{title:source,rows:pending});u.panel([start,middle],side,pending,[head],[1],[]);
  u.structured(events,[{title:head,rows:full,ordinal:1}],[]);
  u.direct(last,side,{title:source,rows:result});
  u.panel(events,side,full,[head],[1],[],undefined,project(replay.state,f.s,side));
  const cut:D[]=[{event:last,code:"missing_start"}];
  u.structured([last],[{title:source,rows:result}],cut);u.panel([last],side,result,[source],[],cut);
  const gap:D[]=[{event:start,code:"step_gap"}];
  u.structured([start,last],[{title:head,rows:openRows,ordinal:1},{title:source,rows:result}],gap);
  u.panel([start,last],side,[...result,...openRows],[source,head],[1],gap);
  for(const mode of modes){const html=u.render([last],side,mode);expect(html).not.toContain(u.card(268));expect(html).not.toContain(f.expensive);}
 }
},30_000);

const mutate=(e:PublicGameEvent,changes:Partial<PublicGameEvent["publicPayload"]>)=>({...e,publicPayload:{...e.publicPayload,...changes}});
const ownPart=(e:PublicGameEvent)=>e.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="directStackInstall")!;
it.each(["de","en","fr"] as const)("direct Stack: exact negative claims, local effects, cuts, gaps and delivery (%s)",locale=>{
 const u=ui(locale),f=paid(),head=u.heading(1068,"played"),source=u.heading(1068,"source");
 const native=nativeCases.find(c=>c.mu===267)!,targetNative=nativeCases.find(c=>c.target==="publicIce")!;
 for(const side of sides){
  const events=project(f.after,f.s,side),[opening,selection,final]=events as [PublicGameEvent,PublicGameEvent,PublicGameEvent];
  const memory=project(native.states[2]!,native.initial,side).at(-1)!,target=project(targetNative.states[2]!,targetNative.initial,side).at(-1)!,installedTarget=project(targetNative.states[3]!,targetNative.initial,side).at(-1)!;
  const full=[...u.returned,...u.result(268,3,[2,0])],payment=[u.pay(3),u.reserve(2,0)];
  function broken(e:PublicGameEvent,codes:D["code"][],rows:Row[],headings:string[],ordinal?:number,description?:string){
   const diags=codes.map(code=>({event:e,code}));
   u.direct(e,side,{title:u.t("panel.sequenceInvalid",{eventId:e.eventId}),rows,...(ordinal!==undefined&&{ordinal})},"direct-stack-install-invalid");
   if(description!==undefined)expect(formatChronicleEvent(e,side,{translate:u.t,cardPresentationsById:u.cards}).description).toBe(description);
   u.structured([e],[],diags);u.panel([e],side,rows,headings,ordinal===undefined?[]:[ordinal],diags);
  }
  // Controlled mutations of already valid native events. Independent actual
  // payment totals survive missing/contradictory nonpayment primary facts.
  const finalPart=ownPart(final);
  const ownActor=u.t(side==="runner"?"actor.you":"actor.runner");
  const playedHeading=u.t("event.cardPlayed",{subject:ownActor,card:u.card(1068)});
  broken(mutate(opening,{chronicleParts:[]}),["invalid_part"],[],[playedHeading],1);
  broken(mutate(opening,{sourceDefinitionId:1072}),["invalid_receipt"],[],[playedHeading],1);
  for(const e of [mutate(final,{chronicleParts:[]}),mutate(final,{directStackInstallPhase:"target"}),mutate(final,{installedCardDefinitionId:267}),mutate(final,{installedProgramCount:2})]){
   broken(e,e.publicPayload.chronicleParts?.length?["invalid_receipt"]:["invalid_part"],payment,[u.choiceHeading(side)]);
  }
  broken(mutate(final,{chronicleParts:[finalPart,finalPart]}),["duplicate_receipt","invalid_receipt"],payment,[u.choiceHeading(side)]);
  // The local payment's actual source must agree; the independent RSC
  // reserve mirror alone cannot falsify a separately proven pool price.
  broken(mutate(final,{sourceDefinitionId:1072}),["invalid_receipt"],[],[]);
  broken(mutate(final,{runnerRecombinedSourceDefinitionId:1072}),["invalid_receipt"],[u.pay(3)],[u.choiceHeading(side)]);
  broken(mutate(final,{runnerRecombinedInstalled:false}),["invalid_receipt"],[u.pay(3)],[u.choiceHeading(side)]);
  for(const [key,value,rows] of [["installCostPaid",4,[u.reserve(2,0)]],["runnerRecombinedReserveSpent",1,[u.pay(3)]]] as const){
   const e=mutate(final,{amounts:{...final.publicPayload.amounts,[key]:value}});
   broken(e,["invalid_receipt"],[...rows],[u.choiceHeading(side)]);
   broken(mutate(e,{chronicleParts:[]}),["invalid_part"],[...rows],[u.choiceHeading(side)]);
  }
  // Actual deinstallation and pre-search shuffle are independent of
  // accepting the primary progress claim. Contradictions in their own
  // source/tuple/count/nested mirrors invalidate them specifically.
  broken(mutate(selection,{chronicleParts:[]}),["invalid_part"],u.returned,[u.choiceHeading(side)]);
  for(const e of [mutate(selection,{installedCardDefinitionId:267}),mutate(selection,{installedProgramCount:2}),mutate(selection,{publicRevealTitles:"synthetic private raw id"})])
   broken(e,["invalid_receipt"],u.returned,[u.choiceHeading(side)]);
  for(const e of [mutate(selection,{runnerRecombinedSourceDefinitionId:1072}),mutate(selection,{runnerRecombinedUninstalledDefinitionIds:"266,226"}),mutate(selection,{runnerRecombinedUninstalledCount:1}),mutate(selection,{targets:{...selection.publicPayload.targets,runnerRecombinedUninstalledDefinitionIds:"266,226"}})])
   broken(e,["invalid_receipt"],[],[]);
  const selectionPart=ownPart(selection);
  if(selectionPart.receipt.kind!=="directStackInstall"||selectionPart.receipt.phase!=="selection"||selection.publicPayload.directStackInstallLocal?.installCost!=="two_reserved_credits")throw Error("actual_return_receipt_required");
  broken(mutate(selection,{chronicleParts:[{...selectionPart,receipt:{...selectionPart.receipt,uninstalledDefinitionIds:[266,226]}}]}),["invalid_receipt"],u.returned,[u.choiceHeading(side)]);
  broken(mutate(selection,{directStackInstallLocal:{...selection.publicPayload.directStackInstallLocal,uninstalledDefinitionIds:[266,226]}}),["invalid_receipt"],[],[]);
  const normalOpening=project(normalMemory.opened,normalMemory.s,side).at(-1)!;
  const normalTrash=u.t("details.sourceTrashed",{source:u.card(186)});
  broken(mutate(normalOpening,{chronicleParts:[]}),["invalid_part"],[u.pay(5)],[normalTrash],undefined,normalTrash);
  const memPart=ownPart(memory);
  broken(mutate(memory,{chronicleParts:[{...memPart,originStateVersion:memPart.originStateVersion+1,step:memPart.step-1}]}),["invalid_receipt"],[],[]);
  const normalMemoryEvent=project(normalMemory.memoryOpened!,normalMemory.s,side).at(-1)!,normalMemoryPart=ownPart(normalMemoryEvent);
  expect(normalMemoryPart.step).toBe(1);
  broken(mutate(normalMemoryEvent,{chronicleParts:[{...normalMemoryPart,originStateVersion:normalMemoryPart.originStateVersion-1,step:2}]}),["invalid_receipt"],[],[]);

  broken(mutate(target,{selectedTargetServerId:"hq"}),["invalid_receipt"],[],[]);
  const targetPayment=[u.pay(7),u.reserve(2,0)];
  for(const e of [mutate(installedTarget,{selectedTargetServerId:"hq"}),mutate(installedTarget,{selectedTargetIcePosition:2}),mutate(installedTarget,{selectedTargetDefinitionId:590}),mutate(installedTarget,{targets:{...installedTarget.publicPayload.targets,selectedTargetIcePosition:2}})])
   broken(e,["invalid_receipt"],targetPayment,[u.choiceHeading(side)]);
  // A cut owns only facts in the actual event. No historical payment or
  // original click badge is manufactured for a continuation.
  for(const [e,rows] of [[selection,[...u.returned,u.progress("searchOpen")]],[memory,[u.progress("directMemory")]],[target,[u.progress("directTarget")]],[final,u.result(268,3,[2,0])]] as const){
   u.direct(e,side,{title:source,rows:[...rows]});
   const diags:D[]=[{event:e,code:"missing_start"}];
   u.structured([e],[{title:source,rows:[...rows]}],diags);
   u.panel([e],side,[...rows],[source],[],diags);
  }
  const gap:D[]=[{event:opening,code:"step_gap"}],openRows=[u.progress("directUninstall")],end=u.result(268,3,[2,0]);
  u.structured([opening,final],[{title:head,rows:openRows,ordinal:1},{title:source,rows:end}],gap);
  u.panel([opening,final],side,[...end,...openRows],[source,head],[1],gap);
  u.structured(events,[{title:head,rows:full,ordinal:1}],[]);
  u.panel(events,side,full,[head],[1],[]);
  const repeated=chronicleDeliveries([...events,final]);expect("events" in repeated?repeated.events:undefined).toEqual(events);
  u.panel([...events,final],side,full,[head],[1],[]);
  const conflict=mutate(final,{directStackInstallPhase:"target"});
  expect(chronicleDeliveries([...events,conflict]).diagnostic).toEqual({...publicEventIdentity(conflict),code:"conflicting_delivery"});
  u.panel([...events,conflict],side,[],[],[],[],"conflicting_delivery");
  const ambiguous={...final,historyRevision:(final.historyRevision??0)+1};
  expect(chronicleDeliveries([...events,ambiguous]).diagnostic).toEqual({...publicEventIdentity(ambiguous),code:"ambiguous_history"});
  u.panel([...events,ambiguous],side,[],[],[],[],"ambiguous_history");
  const revised=events.map((event,i)=>i===0?event:{...event,historyRevision:1});
  u.structured(revised,[{title:head,rows:full,ordinal:1}],[]);u.panel(revised,side,full,[head],[1],[]);
  const effects=[0,1].map(effectId=>({effectId,kind:"add_hosted_credits" as const,side:"runner" as const,visibility:"public" as const,sourceDefinitionId:223,amount:3,reason:"synthetic independent"}));
  const damaged=mutate(final,{chronicleParts:[],resolvedEffects:effects});
  const effectTitle=locale==="de"?"3 Credits auf "+u.card(223)+" gelegt.":locale==="en"?"Added 3 credits to "+u.card(223)+".":"3 crédits placés sur "+u.card(223)+".";
  const checkEffects=(input:PublicGameEvent[],event:PublicGameEvent,eventItemSuppressed:boolean)=>{
   const present=chronicleSequencePresentation(input,u.cards,locale).present(event);
   expect(present.publicPayload.resolvedEffects).toEqual(effects);
   expect(formatChronicleEffectItems(present,side,u.cards,u.t,{eventItemSuppressed,omitTurnActorPrefix:true}).map(item=>({id:item.id,title:item.title,cardDefinitionId:item.cardDefinitionId,actionUse:item.actionUse,rows:item.resultLines??[],diagnostic:item.diagnostic}))).toEqual([0,1].map(effectId=>({id:event.eventId+":effect:"+effectId,title:effectTitle,cardDefinitionId:223,actionUse:undefined,rows:[],diagnostic:undefined})));
  };
  checkEffects([damaged],damaged,false);
  broken(damaged,["invalid_part"],payment,[effectTitle,effectTitle,u.choiceHeading(side)]);
  const valid=mutate(final,{resolvedEffects:effects});
  checkEffects([opening,selection,valid],valid,true);
  u.structured([opening,selection,valid],[{title:head,rows:full,ordinal:1}],[]);
  u.panel([opening,selection,valid],side,full,[effectTitle,effectTitle,head],[1],[]);
 }
},30_000);

// Actual offered atomary activation (the starting fixture prepares the Heap).
// Expected rows are fixed independently of the current native receipt/formatter.
it.each(["de","en","fr"] as const)("direct Heap: actual atomic source, payment, and installation (%s)",locale=>{
 const u=ui(locale);
 const prepared=recoverySetup();prepared.runner.clicks=4;
 const f=installRecovery(prepared,662);
 const target=putInHeap(f.state,223),initial=structuredClone(f.state);
 const action=activation(f.state,f.id)!;
 expect(action.payload?.targetCardId).toBe(target);
 const result=submit(f.state,action);if(!result.ok)throw Error(result.error.message);
 expect(result.state.runner.credits).toBe(initial.runner.credits-5);
 expect(result.state.runner.clicks).toBe(initial.runner.clicks-1);
 expect(result.state.cardInstances[f.id]!.zone.zone).toBe("removed_from_game");
 expect(result.state.runner.rig.programs).toContain(target);
 const replay=replayEvents(initial,result.state.eventLog.slice(initial.eventLog.length));expect(replay.ok).toBe(true);
 expect(replay.actualFinalStateHash).toBe(hashState(result.state));
 const rows=[
  row("direct:sourceRemoved",locale==="de"?"Quelle aus dem Spiel entfernt":locale==="en"?"Source removed from the game":"Source retirée de la partie"),
  row("direct:installPayment",u.t("details.installCost",{total:5})),
  row("direct:installed",locale==="de"?u.card(223)+" aus der Ablage ohne zusätzliche Aktion installiert":locale==="en"?u.card(223)+" installed from the heap without an additional action":u.card(223)+" installé depuis le tas sans action supplémentaire",[223]),
 ];
 for(const side of sides){
  const events=project(result.state,initial,side),replayed=project(replay.state,initial,side);
  expect(events).toHaveLength(1);expect(events).toEqual(replayed);
  const event=events[0]!,expected={title:u.heading(662,"activated"),rows,ordinal:2};
  u.structured(events,[expected],[]);
  u.direct(event,side,expected);
  u.panel(events,side,rows,[u.t("details.hostedAdded",{amount:3,source:u.card(223)}),expected.title],[2],[],undefined,replayed);
  expect(new Set(publicChronicleCardDefinitionIds(event))).toEqual(new Set([662,223]));
 }
},60_000);

const heapWire=(event:PublicGameEvent):PublicGameEvent=>JSON.parse(JSON.stringify(event));
function repeatedHeapActivations(){
 const prepared=recoverySetup();prepared.runner.clicks=4;
 const f=installRecovery(prepared,662),recover=putInHeap(f.state,662),cloak=putInHeap(f.state,223);
 const initial=structuredClone(f.state);
 const use=(state:GameState,source:string,target:string)=>{
  const offer=getLegalActions(state,"runner").find(a=>a.type==="activated_card_ability"&&a.source===source&&a.payload?.targetCardId===target);
  expect(offer).toBeDefined();
  const result=submit(state,offer!);if(!result.ok)throw Error(result.error.message);return result.state;
 };
 const first=use(initial,f.id,recover),second=use(first,recover,cloak);
 expect(first.cardInstances[f.id]!.zone.zone).toBe("removed_from_game");
 expect(first.runner.rig.programs).toContain(recover);
 expect(second.cardInstances[recover]!.zone.zone).toBe("removed_from_game");
 expect(second.runner.rig.programs).toContain(cloak);
 expect(first.runner.credits).toBe(initial.runner.credits);
 expect(second.runner.credits).toBe(initial.runner.credits-5);
 expect(second.runner.clicks).toBe(initial.runner.clicks-2);
 return {initial,first,second,source:f.id,recover,cloak};
}
type HeapExpected={id:number,price:number,ordinal:number,host?:{definitionId:number,zone:"programs"|"hardware",position:number},target?:{kind:"ice",server:"hq"|"rd",position:number,definitionId?:number}|{kind:"subtype",subtype:string},hostedPayment?:{definitionId:number,amount:number,pool:number,recurring?:number}};
function heapRows(u:ReturnType<typeof ui>,p:HeapExpected){
 return [
  row("direct:sourceRemoved",u.t("resultList.directSourceRemoved")),
  row("direct:installPayment",u.t("details.installCost",{total:p.price})),
  ...(p.hostedPayment?[row("direct:installPaymentBreakdown",[
    ...(p.hostedPayment.pool>0?[u.t("details.paymentPool",{amount:p.hostedPayment.pool})]:[]),
    u.t("details.paymentHosted",{amount:p.hostedPayment.amount,sources:u.card(p.hostedPayment.definitionId)}),
    ...(p.hostedPayment.recurring?[u.t("details.paymentRecurringShare",{amount:p.hostedPayment.recurring})]:[]),
  ].join(" "),[p.hostedPayment.definitionId])]:[]),
  row("direct:installed",u.t("resultList.directHeapInstalled",{program:u.card(p.id)}),[p.id]),
  ...(p.host?[row("direct:host",u.t("resultList.directHostedAt",{host:u.card(p.host.definitionId),zone:p.host.zone,position:p.host.position}),[p.host.definitionId])]:[]),
  ...(p.target?.kind==="subtype"?[row("direct:target",u.t("details.installedProgramSubtype",{subtype:u.t(`details.subtype_${p.target.subtype}`)}))]:p.target?[row("direct:target",u.t("resultList.directTargetAt",{target:u.t("details.installedPosition",{server:u.t(`server.${p.target.server}`),area:"ice",position:p.target.position})+(p.target.definitionId===undefined?"":" ("+u.card(p.target.definitionId)+")")}),p.target.definitionId===undefined?[]:[p.target.definitionId])]:[]),
 ];
}
it.each(["de","en","fr"] as const)("direct Heap: two actual uses, same-definition zero, cropped completion, delivery and replay (%s)",locale=>{
 const u=ui(locale),f=repeatedHeapActivations();
 const replay=replayEvents(f.initial,f.second.eventLog.slice(f.initial.eventLog.length));expect(replay.ok).toBe(true);
 expect(replay.actualFinalStateHash).toBe(hashState(f.second));
 const first=heapRows(u,{id:662,price:0,ordinal:2}),second=heapRows(u,{id:223,price:5,ordinal:3});
 const heading=u.heading(662,"activated"),effect=u.t("details.hostedAdded",{source:u.card(223),amount:3});
 const a={title:heading,rows:first,ordinal:2},b={title:heading,rows:second,ordinal:3};
 for(const side of sides){
  const events=project(f.second,f.initial,side),playedReplay=project(replay.state,f.initial,side);
  expect(events).toHaveLength(2);expect(events).toEqual(playedReplay);
  const [zero,paid]=events as [PublicGameEvent,PublicGameEvent];
  u.structured(events,[a,b],[]);u.panel(events,side,[...second,...first],[effect,heading,heading],[3,2],[],undefined,playedReplay);
  u.direct(zero,side,a);u.direct(paid,side,b);
  u.structured(events.map(heapWire),[a,b],[]);
  u.panel(events.map(heapWire),side,[...second,...first],[effect,heading,heading],[3,2],[]);
  u.structured([paid],[b],[]);u.panel([paid],side,second,[effect,heading],[3],[]);
  const repeat=[zero,paid,heapWire(paid)];expect(chronicleDeliveries(repeat)).toMatchObject({events});
  u.panel(repeat,side,[...second,...first],[effect,heading,heading],[3,2],[]);
  const revision={...paid,historyRevision:1};
  u.panel([zero,revision],side,[...second,...first],[effect,heading,heading],[3,2],[]);
  u.panel([zero,paid,revision],side,[],[],[],[],"ambiguous_history");
  u.panel([zero,paid,mutate(paid,{installCostPaid:6})],side,[],[],[],[],"conflicting_delivery");
  expect(new Set(publicChronicleCardDefinitionIds(zero))).toEqual(new Set([662]));
  expect(new Set(publicChronicleCardDefinitionIds(paid))).toEqual(new Set([662,223]));
  // Missing presentation metadata does not invent a title or remove a
  // proven public definition reference (same-definition physical copies).
  const partial={...u.cards};delete partial[662];
  const unknownHead=u.t("resultList.activated",{source:u.t("card.unknown")}),
    unknownRows=[...first.slice(0,2),row("direct:installed",u.t("resultList.directHeapInstalled",{program:u.t("card.unknown")}),[662])];
  const partialItem=formatChronicleEvent(zero,side,{translate:u.t,cardPresentationsById:partial});
  expect({title:partialItem.title,rows:partialItem.resultLines,actionUse:partialItem.actionUse?.start}).toEqual({title:unknownHead,rows:unknownRows,actionUse:2});
  for(const mode of modes){
   const html=u.render([zero],side,mode,partial);
   // The Panel can obtain the real public localized title from its existing
   // catalog lookup in DE/FR; EN with no supplied title stays unknown.
   expect(markupElementTexts(html,"li",undefined,true)).toEqual((locale==="en"?unknownRows:first).map(r=>r.text));
   expect(markupElementTexts(html,"strong",undefined,true)).toEqual([locale==="en"?unknownHead:heading]);
   expect(badges(html)).toEqual([u.t("actionUse.single",{start:2})]);
   expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual([]);
  }
  for(const event of events){
   const evidence=JSON.stringify([event.publicPayload.chronicleParts,event.publicPayload.directStackInstallLocal]);
   for(const id of [f.source,f.recover,f.cloak])expect(evidence).not.toContain(id);
  }
 }
 // Native concealed Heap twin: change only the unoffered facedown
 // program definition in the deliberately prepared second start position. Two native source
 // installs have spent two actions; refilling clicks does not reset them.
 const native=directHeapInstallFixture(),twin=structuredClone(native.before);
 twin.cardInstances[native.hidden]!.definitionId=247;
 expect(native.before.cardInstances[native.hidden]!.definitionId).toBe(35);
 expect(twin.cardInstances[native.hidden]!.faceup).toBe(false);
 const offered=heapActivationOffers(twin,native.source,native.target)[0]!;
 expect(offered).toBeDefined();
 expect(heapActivationOffers(twin,native.source,native.hidden)).toEqual([]);
 const played=heapActivationApply(twin,offered);
 for(const side of sides){
  const a=project(native.after,native.before,side),b=project(played,twin,side);
  expect(a).toEqual(b);
  expect(publicChronicleCardDefinitionIds(b[0]!)).not.toContain(247);
  expect(publicChronicleCardDefinitionIds(a[0]!)).not.toContain(35);
  u.panel(b,side,heapRows(u,{id:223,price:5,ordinal:3}),[effect,heading],[3],[],undefined,a);
 }
},60_000);

it.each(["de","en","fr"] as const)("direct Heap: copied wire defects retain independent real payment, movement, RFG and badges (%s)",locale=>{
 const u=ui(locale),f=repeatedHeapActivations();
 for(const side of sides){
  const events=project(f.second,f.initial,side);
  for(const [event,p] of [[events[0]!,{id:662,price:0,ordinal:2}],[events[1]!,{id:223,price:5,ordinal:3}]] as const){
   const rows=heapRows(u,p),subject=u.t(side==="runner"?"actor.you":"actor.runner"),
     actionTitle=u.t("event.abilityUsed",{subject,card:u.card(662)});
   const nativeEffects=p.id===223?[u.t("details.hostedAdded",{amount:3,source:u.card(223)})]:[];
   const fullIds=new Set([662,p.id]);
   function broken(e:PublicGameEvent,codes:D["code"][],expected:Row[],ord:number|null=p.ordinal,heads=[...nativeEffects,actionTitle],description?:string){
    const diags=codes.map(code=>({event:e,code}));
    u.structured([e],[],diags);
    u.direct(e,side,{title:u.t("panel.sequenceInvalid",{eventId:e.eventId}),rows:expected,...(ord===null?{}:{ordinal:ord})},"direct-stack-install-invalid");
    if(description!==undefined)expect(formatChronicleEvent(e,side,{translate:u.t,cardPresentationsById:u.cards}).description).toBe(description);
    u.panel([e],side,expected,heads,ord===null?[]:[ord],diags);
   }
   for(const witness of ["local","part"] as const){
    for(const field of ["creditsPaid","definitionId","sourceRemoved","paidClicks","payment"] as const){
     const copy=heapWire(event),payload=copy.publicPayload as unknown as {
      directStackInstallLocal:{receipt:Record<string,unknown>},chronicleParts:{receipt:Record<string,unknown>}[]
     };
     delete (witness==="local"?payload.directStackInstallLocal.receipt:payload.chronicleParts[0]!.receipt)[field];
     broken(copy,witness==="local"?["invalid_receipt"]:["invalid_part","invalid_receipt"],rows,p.ordinal,[...nativeEffects,actionTitle],actionTitle);
     expect(new Set(publicChronicleCardDefinitionIds(copy))).toEqual(fullIds);
    }
   }
   const missingLocal=heapWire(event);delete missingLocal.publicPayload.directStackInstallLocal;
   broken(missingLocal,["invalid_receipt"],rows,p.ordinal,[...nativeEffects,actionTitle],actionTitle);
   const missingPart=mutate(event,{chronicleParts:[]});
   broken(missingPart,["invalid_part"],rows,p.ordinal,[...nativeEffects,actionTitle],actionTitle);
   const missingBoth=mutate(missingLocal,{chronicleParts:[]});
   broken(missingBoth,["invalid_part"],[],null,nativeEffects);
   expect(new Set(publicChronicleCardDefinitionIds(missingBoth))).toEqual(new Set(p.id===223?[223]:[]));
   const wrongPayment=mutate(event,{installCostPaid:p.price+1});
   broken(wrongPayment,["invalid_receipt"],[rows[0]!,rows[2]!]);
   const wrongIdentity=mutate(event,{installedCardDefinitionId:596});
   broken(wrongIdentity,["invalid_receipt"],rows.slice(0,2));
   expect(publicChronicleCardDefinitionIds(wrongIdentity)).not.toContain(596);
   const duplicate=mutate(event,{chronicleParts:[ownPart(event),ownPart(event)]});
   broken(duplicate,["duplicate_receipt","invalid_receipt"],rows);
   const incorrectBadge=mutate(event,{turnActionOrdinalEnd:p.ordinal+3});
   broken(incorrectBadge,["invalid_receipt"],rows,null);
   // Distinct public effects of the same kind/value must not be collapsed
   // just because their shared direct-install primary is damaged.
   const extras=[...event.publicPayload.resolvedEffects??[],
    ...[10,11].map(effectId=>({effectId,kind:"add_hosted_credits" as const,side:"corp" as const,visibility:"public" as const,sourceDefinitionId:223,amount:2,reason:"synthetic independent"})),
    ...[12,13].map(effectId=>({effectId,kind:"trash_card" as const,side:"corp" as const,visibility:"public" as const,sourceDefinitionId:223,cardDefinitionId:491,amount:1,reason:"synthetic independent"})),
    ...[14,15].map(effectId=>({effectId,kind:"lose_credits" as const,side:"corp" as const,visibility:"public" as const,sourceDefinitionId:223,amount:1,reason:"synthetic independent"}))];
   const withEffects=mutate(missingPart,{resolvedEffects:extras,creditChanges:[...event.publicPayload.creditChanges??[],{side:"corp",before:5,after:3}]});
   const paidEffect=u.t("effect.creditsLost",{subject:u.t(side==="corp"?"actor.you":"actor.corp"),source:u.card(223),amount:1});
   const movedEffect=u.t("effect.namedCardTrashedBySource",{subject:u.t(side==="corp"?"actor.you":"actor.corp"),source:u.card(223),card:u.card(491)});
   const addEffect=u.t("details.hostedAdded",{source:u.card(223),amount:2});
   broken(withEffects,["invalid_part"],rows,p.ordinal,[paidEffect,paidEffect,movedEffect,movedEffect,addEffect,addEffect,...nativeEffects,actionTitle]);
   expect(new Set(publicChronicleCardDefinitionIds(withEffects))).toEqual(new Set([662,p.id,223,491]));
  }
 }
},60_000);

// Positive other-family controls and only copied, synthetic foreign Local
// carriers. No new native action or private candidate is claimed here.
it.each(["de","en","fr"] as const)("direct Heap: foreign Local carriers cannot steal or disclose a valid other-family result (%s)",locale=>{
 const u=ui(locale),f=repeatedHeapActivations(),grip=runnerGripReturnFixture(377),archives=corpArchivesRecoveryFixture(1008),temporary=temporaryProgramInstall("heap",213,false,false);
 const heap=heapRows(u,{id:662,price:0,ordinal:2}),heapHead=u.heading(662,"activated");
 for(const side of sides){
  const current=project(f.first,f.initial,side)[0]!;
  for(const foreign of ["grip","archives","temporary"] as const){
   const event=heapWire(current);
   Object.assign(event.publicPayload,foreign==="grip"?
    {runnerGripReturnLocal:{receipt:{paidCredits:999,returnedDefinitionId:596}},returnedDefinitionId:596}:
    foreign==="archives"?
    {corpArchivesRecoveryLocal:{receipt:{paidCredits:999,revealedDefinitionIds:[596]}},archivesRevealDefinitionIds:"596"}:
    {temporaryProgramInstallLocal:{receipt:{definitionId:596}},returnedCardDefinitionIds:"596"});
   u.structured([event],[{title:heapHead,rows:heap,ordinal:2}],[]);
   u.direct(event,side,{title:heapHead,rows:heap,ordinal:2});
   u.panel([event],side,heap,[heapHead],[2],[]);
   expect(new Set(publicChronicleCardDefinitionIds(event))).toEqual(new Set([662]));
   const projected=chronicleSequencePresentation([event],u.cards,locale).present(event);
   expect(new Set(publicChronicleCardDefinitionIds(projected))).toEqual(new Set([662]));
   for(const mode of modes)expect(u.render([event],side,mode)).not.toContain(u.card(596));
   // Neither atom witness exists, but its actual native marker still owns
   // the diagnostic. A malformed unrelated Local cannot steal it.
   const missing=heapWire(event);delete missing.publicPayload.directStackInstallLocal;
   missing.publicPayload.chronicleParts=[];
   const diags:D[]=[{event:missing,code:"invalid_part"}];
   u.structured([missing],[],diags);
   u.direct(missing,side,{title:u.t("panel.sequenceInvalid",{eventId:missing.eventId}),rows:[]},"direct-stack-install-invalid");
   u.panel([missing],side,[],[],[],diags);
   expect(publicChronicleCardDefinitionIds(missing)).toEqual([]);
  }
  // Foreign atom-shaped Local on true Grip and Archives opening. The
  // independently valid source/action/payment and movement remain owned.
  for(const [native,expected,heading,ids] of [
   [project(grip.after,grip.before,side)[0]!,[
     row("gripReturn:paid",u.t("resultList.paid",{amount:1})),
     row("gripReturn:moved",u.t("resultList.runnerGripReturned",{card:u.card(281),zone:"heap"}),[281]),
    ],u.heading(377,"activated"),[377,281]],
   [project(archives.opened,archives.before,side)[0]!,[
     row("archivesRecovery:paid",u.t("resultList.paid",{amount:1})),
     row("archivesRecovery:progress",u.t("resultList.archivesRecoverySelect",{filter:"ice"}),[],true),
    ],u.heading(1008,"activated"),[1008]],
  ] as const){
   const event=heapWire(native);
   Object.assign(event.publicPayload,{directStackInstallLocal:{installCost:"heap_discount",receipt:{kind:"directStackInstall",definitionId:596}},installedProgramDefinitionId:596});
   u.structured([event],[{title:heading,rows:[...expected],ordinal:1}],[]);
   u.direct(event,side,{title:heading,rows:[...expected],ordinal:1});
   u.panel([event],side,[...expected],[heading],[1],[]);
   expect(new Set(publicChronicleCardDefinitionIds(event))).toEqual(new Set(ids));
   const projected=chronicleSequencePresentation([event],u.cards,locale).present(event);
   expect(new Set(publicChronicleCardDefinitionIds(projected))).toEqual(new Set(ids));
   for(const mode of modes)expect(u.render([event],side,mode)).not.toContain(u.card(596));
  }
  // Actual Temporary Heap completion, including its genuine shuffle and
  // open return obligation, is not a permanent direct Heap installation.
  const te=project(temporary.installed,temporary.before,side),last=heapWire(te.at(-1)!);
  Object.assign(last.publicPayload,{directStackInstallLocal:{installCost:"heap_discount",receipt:{kind:"directStackInstall",definitionId:596}},
    targetIceDefinitionId:596});
  const tempRows=[
   row("temporary:paid",u.t("resultList.paid",{amount:3})),
   row("temporary:installed",u.t("resultList.temporaryInstalled",{program:u.card(213),origin:u.t("details.temporaryInstallFromHeap")}),[213]),
   row("temporary:shuffle",u.t("details.searchShuffled")),
   row("temporary:laterReturn",u.t("details.returnsAtTurnEnd")),
  ];
  const tempHead=u.heading(322,"played"),tempEvents=[...te.slice(0,-1),last];
  u.structured(tempEvents,[{title:tempHead,rows:tempRows,ordinal:1}],[]);
  u.panel(tempEvents,side,tempRows,[tempHead],[1],[]);
  expect(new Set(publicChronicleCardDefinitionIds(last))).toEqual(new Set([322,213]));
  expect(new Set(publicChronicleCardDefinitionIds(chronicleSequencePresentation(tempEvents,u.cards,locale).present(last)))).toEqual(new Set([322,213]));
  for(const mode of modes)expect(u.render(tempEvents,side,mode)).not.toContain(u.card(596));
  // Same Local slot overwritten on a genuine old Stack completion:
  // old primary is actually damaged, not a basis for a Heap reconstruction.
  const stackCase=nativeCases.find(c=>c.target==="publicIce")!;
  const stackEvent=project(stackCase.states.at(-1)!,stackCase.initial,side).at(-1)!;
  const stackRows=u.result(stackCase.id,stackCase.price,stackCase.reserve,stackCase.target);
  const stackHead=u.heading(stackCase.source,"source");
  u.direct(stackEvent,side,{title:stackHead,rows:stackRows});
  const badStack=heapWire(stackEvent);
  Object.assign(badStack.publicPayload,{directStackInstallLocal:{installCost:"heap_discount",receipt:{kind:"directStackInstall",definitionId:596}},
    targetIceDefinitionId:596,resolvedEffects:[...(stackEvent.publicPayload.resolvedEffects??[]),
      {effectId:50,kind:"add_hosted_credits",visibility:"public",side:"corp",sourceDefinitionId:223,amount:2,reason:"synthetic independent"}]});
  const stackDiags:D[]=[{event:badStack,code:"invalid_receipt"}];
  u.structured([badStack],[],stackDiags);
  u.direct(badStack,side,{title:u.t("panel.sequenceInvalid",{eventId:badStack.eventId}),rows:[]},"direct-stack-install-invalid");
  u.panel([badStack],side,[],[u.t("details.hostedAdded",{source:u.card(223),amount:2})],[],stackDiags);
  expect(new Set(publicChronicleCardDefinitionIds(badStack))).toEqual(new Set([223]));
  expect(new Set(publicChronicleCardDefinitionIds(chronicleSequencePresentation([badStack],u.cards,locale).present(badStack)))).toEqual(new Set([223]));
  for(const mode of modes)expect(u.render([badStack],side,mode)).not.toContain(u.card(596));
  // A malformed bare Local without a genuine family marker is never a
  // disclosure authority, even when a nested value is a real catalog ID.
  const unbound:PublicGameEvent={...current,type:"gain_credit",publicPayload:{actor:"runner",actionType:"gain_credit"}};
  Object.assign(unbound.publicPayload,{directStackInstallLocal:{sourceDefinitionId:596,receipt:{payment:{sourceDefinitionIds:[588]}}}});
  expect(publicChronicleCardDefinitionIds(unbound)).toEqual([]);
 }
},60_000);

// Real offered host and target are independent dimensions. The expected
// price, physical slot, subtype and payment are prescribed by these chosen
// native alternatives, never recovered from the presented receipt.
it.each(["de","en","fr"] as const)("direct Heap: hosted source, actual host slots, visible/private ICE and subtype/payment variants (%s)",locale=>{
 const u=ui(locale),heading=u.heading(662,"activated"),hosted=directHeapHostTargetPosition(),subtypes=directHeapSubtypePaymentPosition();
 function check(before:GameState,after:GameState,p:HeapExpected,ids:number[],hiddenIce=false){
  const rows=heapRows(u,p),expected={title:heading,rows,ordinal:p.ordinal};
  const replay=replayEvents(before,after.eventLog.slice(before.eventLog.length));expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for(const side of sides){
   const events=project(after,before,side),rs=project(replay.state,before,side);
   expect(events).toHaveLength(1);expect(events).toEqual(rs);const e=events[0]!;
   u.structured(events,[expected],[]);u.direct(e,side,expected);
   u.panel(events,side,rows,[heading],[p.ordinal],[],undefined,rs);
   expect(new Set(publicChronicleCardDefinitionIds(e))).toEqual(new Set(ids));
   if(p.host?.position===1&&p.target?.kind==="ice"&&p.target.definitionId!==undefined){
    const actionTitle=u.t("event.abilityUsed",{subject:u.t(side==="runner"?"actor.you":"actor.runner"),card:u.card(662)});
    for(const witness of ["local","part"] as const)for(const field of ["host","target"] as const){
     const damaged=heapWire(e),data=damaged.publicPayload as unknown as {directStackInstallLocal:{receipt:Record<string,unknown>},chronicleParts:{receipt:Record<string,unknown>}[]};
     delete (witness==="local"?data.directStackInstallLocal.receipt:data.chronicleParts[0]!.receipt)[field];
     const diags:D[]=witness==="local"?[{event:damaged,code:"invalid_receipt"}]:[{event:damaged,code:"invalid_part"},{event:damaged,code:"invalid_receipt"}];
     u.structured([damaged],[],diags);
     u.direct(damaged,side,{title:u.t("panel.sequenceInvalid",{eventId:damaged.eventId}),rows,ordinal:p.ordinal},"direct-stack-install-invalid");
     u.panel([damaged],side,rows,[actionTitle],[p.ordinal],diags);
     expect(new Set(publicChronicleCardDefinitionIds(damaged))).toEqual(new Set(ids));
    }
    // A type-valid explicit absent placement disputes just that dimension.
    for(const field of ["host","target"] as const){
     const disputed=heapWire(e),local=disputed.publicPayload.directStackInstallLocal!;
     if(local.installCost!=="heap_discount")throw Error("actual heap local missing");
     local.receipt[field]=null;
     const expectedRows=rows.filter(r=>r.key!==`direct:${field}`);
     const diags:D[]=[{event:disputed,code:"invalid_receipt"}];
     u.structured([disputed],[],diags);
     u.direct(disputed,side,{title:u.t("panel.sequenceInvalid",{eventId:disputed.eventId}),rows:expectedRows,ordinal:p.ordinal},"direct-stack-install-invalid");
     u.panel([disputed],side,expectedRows,[actionTitle],[p.ordinal],diags);
    }
   }
   if(p.hostedPayment){
    const disputed=mutate(e,{runnerInstallPaymentSourceDefinitionIds:"596"}),expectedRows=rows.filter(r=>r.key!=="direct:installPaymentBreakdown");
    const actionTitle=u.t("event.abilityUsed",{subject:u.t(side==="runner"?"actor.you":"actor.runner"),card:u.card(662)}),diags:D[]=[{event:disputed,code:"invalid_receipt"}];
    u.structured([disputed],[],diags);
    u.direct(disputed,side,{title:u.t("panel.sequenceInvalid",{eventId:disputed.eventId}),rows:expectedRows,ordinal:p.ordinal},"direct-stack-install-invalid");
    u.panel([disputed],side,expectedRows,[actionTitle],[p.ordinal],diags);
    expect(publicChronicleCardDefinitionIds(disputed)).not.toContain(596);
   }
   if(hiddenIce){
    // Concealed actual ICE remains just its public Fort/slot. A fabricated
    // targetIceDefinitionId is not a native atom publication, even equal
    // to the actual hidden definition, and never enters either collector.
    for(const location of ["flat","targets","amounts"] as const){
     const bad=heapWire(e),alias={targetIceDefinitionId:469};
     Object.assign(bad.publicPayload,location==="flat"?alias:{[location]:{...bad.publicPayload[location],...alias}});
     const diags:D[]=[{event:bad,code:"invalid_receipt"}],actionTitle=u.t("event.abilityUsed",{subject:u.t(side==="runner"?"actor.you":"actor.runner"),card:u.card(662)});
     u.structured([bad],[],diags);
     u.direct(bad,side,{title:u.t("panel.sequenceInvalid",{eventId:bad.eventId}),rows,ordinal:p.ordinal},"direct-stack-install-invalid");
     u.panel([bad],side,rows,[actionTitle],[p.ordinal],diags);
     expect(new Set(publicChronicleCardDefinitionIds(bad))).toEqual(new Set(ids));
     expect(new Set(publicChronicleCardDefinitionIds(chronicleSequencePresentation([bad],u.cards,locale).present(bad)))).toEqual(new Set(ids));
     for(const mode of modes)expect(u.render([bad],side,mode)).not.toContain(u.card(469));
    }
   }
  }
 }
 // Two program hosts and the recovery source were already installed this turn.
 for(const [host,position] of [[hosted.host,1],[hosted.host2,2]] as const){
  for(const [ice,server,definitionId] of [[hosted.ice,"rd",465],[hosted.hiddenIce,"hq",undefined]] as const){
   const action=heapActivationOffers(hosted.before,hosted.source,hosted.target).find(a=>heapOfferMatches(a,{host,ice}));
   expect(action).toBeDefined();
   const after=heapActivationApply(hosted.before,action!);
   expect(after.cardInstances[hosted.target]!.hostedOn).toBe(host);
   expect(after.cardInstances[hosted.source]!.zone.zone).toBe("removed_from_game");
   expect(after.runner.credits).toBe(hosted.before.runner.credits-7);
   check(hosted.before,after,{id:138,price:7,ordinal:4,host:{definitionId:245,zone:"programs",position},target:{kind:"ice",server,position:1,...(definitionId!==undefined&&{definitionId})}},[662,138,245,...(definitionId!==undefined?[definitionId]:[])],definitionId===undefined);
  }
 }
 // The hardware Daemon and recovery source already spent two actions;
 // the hardware is a separate public host zone.
 const hardware=installRecovery(recoverySetup("runner",{...recoveryRunnerDeck,cards:[...recoveryRunnerDeck.cards,{id:197,quantity:3},{id:150,quantity:3}]}),197),
   hsource=installRecovery(hardware.state,662),htarget=putInHeap(hsource.state,150);
 hsource.state.runner.clicks=4;
 const ha=heapActivationOffers(hsource.state,hsource.id,htarget).find(a=>heapOfferMatches(a,{host:hardware.id,subtype:"wall"}))!;
 expect(ha).toBeDefined();
 const hafter=heapActivationApply(hsource.state,ha);
 expect(hafter.cardInstances[htarget]!.hostedOn).toBe(hardware.id);
 expect(hafter.runner.credits).toBe(hsource.state.runner.credits-8);
 check(hsource.state,hafter,{id:150,price:8,ordinal:3,host:{definitionId:197,zone:"hardware",position:1},target:{kind:"subtype",subtype:"wall"}},[662,150,197]);
 // The host, source and payer were installed in this turn, even for the pool-only offer.
 const offers=heapActivationOffers(subtypes.before,subtypes.source,subtypes.target);
 expect(offers).toHaveLength(18);
 for(const subtype of ["wall","code_gate","sentry"] as const)for(const pay of [0,1,2])for(const hostedInstall of [false,true]){
  const action=offers.find(a=>heapOfferMatches(a,{subtype,payment:pay})&&
    String(a.payload?.heapInstallActionId).split(".").includes(subtypes.host)===hostedInstall);
  expect(action).toBeDefined();
  const after=heapActivationApply(subtypes.before,action!);
  expect(after.cardInstances[subtypes.target]!.hostedOn).toBe(hostedInstall?subtypes.host:undefined);
  expect(after.runner.credits).toBe(subtypes.before.runner.credits-(8-pay));
  check(subtypes.before,after,{id:150,price:8,ordinal:4,target:{kind:"subtype",subtype},...(hostedInstall&&{host:{definitionId:245,zone:"programs",position:1} as const}),...(pay>0&&{hostedPayment:{definitionId:287,amount:pay,pool:8-pay}})},[662,150,...(hostedInstall?[245]:[]),...(pay>0?[287]:[])]);
 }
},60_000);

// Actual OnInstall restriction remains a separate public pending result.
// No Run has been played merely by recovering the program.
it.each(["de","en","fr"] as const)("direct Heap: actual mandatory OnInstall Run remains a separate pending effect (%s)",locale=>{
 // One actual source installation precedes the activation in each fixture.
 const u=ui(locale),f=directHeapRequiredRunFixture(),rows=heapRows(u,{id:1178,price:0,ordinal:2}),heading=u.heading(662,"activated");
 const replay=replayEvents(f.before,f.after.eventLog.slice(f.before.eventLog.length));expect(replay.ok).toBe(true);
 expect(replay.actualFinalStateHash).toBe(hashState(f.after));
 expect(f.after.runner.rig.programs).toContain(f.target);
 expect(f.after.run).toBeUndefined();
 expect(getLegalActions(f.after,"runner").some(a=>a.type==="start_run")).toBe(true);
 for(const side of sides){
  const events=project(f.after,f.before,side),rs=project(replay.state,f.before,side);
  expect(events).toHaveLength(1);expect(events).toEqual(rs);const event=events[0]!;
  const subject=u.t(side==="runner"?"actor.you":"actor.runner"),
    pending=u.t("event.requiredInstallRunPending",{subject,card:u.card(1178)});
  expect(event.publicPayload.resolvedEffects?.filter(e=>e.kind==="required_install_run_pending"&&e.sourceDefinitionId===1178)).toHaveLength(1);
  u.structured(events,[{title:heading,rows,ordinal:2}],[]);u.direct(event,side,{title:heading,rows,ordinal:2});
  u.panel(events,side,rows,[pending,heading],[2],[],undefined,rs);
  const damaged=mutate(event,{chronicleParts:[]}),diags:D[]=[{event:damaged,code:"invalid_part"}];
  u.structured([damaged],[],diags);
  u.direct(damaged,side,{title:u.t("panel.sequenceInvalid",{eventId:damaged.eventId}),rows,ordinal:2},"direct-stack-install-invalid");
  u.panel([damaged],side,rows,[pending,u.t("event.abilityUsed",{subject,card:u.card(662)})],[2],diags);
  expect(new Set(publicChronicleCardDefinitionIds(damaged))).toEqual(new Set([662,1178]));
 }
 // Another actual installation is free despite a net +1 Credit; the
 // independent public gain must not turn into a negative installation price.
 const g=installRecovery(recoverySetup("runner",{...recoveryRunnerDeck,cards:[...recoveryRunnerDeck.cards,{id:1182,quantity:3}]}),662),gain=putInHeap(g.state,1182);
 g.state.runner.clicks=4;
 const gained=heapActivationApply(g.state,heapActivationOffers(g.state,g.id,gain)[0]!);
 expect(gained.runner.credits-g.state.runner.credits).toBe(1);
 const gainRows=heapRows(u,{id:1182,price:0,ordinal:2});
 const gainReplay=replayEvents(g.state,gained.eventLog.slice(g.state.eventLog.length));expect(gainReplay.ok).toBe(true);
 expect(gainReplay.actualFinalStateHash).toBe(hashState(gained));
 for(const side of sides){
  const events=project(gained,g.state,side),rs=project(gainReplay.state,g.state,side);
  expect(events).toHaveLength(1);expect(events).toEqual(rs);const e=events[0]!;
  const subject=u.t(side==="runner"?"actor.you":"actor.runner"),gainText=u.t("effect.creditsGained",{subject,source:u.card(1182),amount:1});
  u.structured(events,[{title:heading,rows:gainRows,ordinal:2}],[]);u.direct(e,side,{title:heading,rows:gainRows,ordinal:2});
  u.panel(events,side,gainRows,[gainText,heading],[2],[],undefined,rs);
  expect(new Set(publicChronicleCardDefinitionIds(e))).toEqual(new Set([662,1182]));
 }
},60_000);

// One narrowly bound reviewer counterprobe: a genuinely emitted strong
// atom marker does not become a Grip Return merely because its own action
// coordinates are corrupted along with a synthetic foreign Local.
it("direct Heap: incompatible strong marker retains its own diagnostic despite weak foreign Local",()=>{
 const u=ui("de"),f=repeatedHeapActivations(),native=project(f.first,f.initial,"runner")[0]!;
 for(const corruption of ["actor","version"] as const){
  const bad=heapWire(native);
  if(corruption==="actor")bad.publicPayload.actor="corp";
  else bad.stateVersionAfter++;
  Object.assign(bad.publicPayload,{runnerGripReturnLocal:{receipt:{paidCredits:999,returnedDefinitionId:596}},returnedDefinitionId:596});
  const diags:D[]=corruption==="actor"?[{event:bad,code:"invalid_receipt"}]:[{event:bad,code:"binding_mismatch"},{event:bad,code:"invalid_receipt"}];
  u.direct(bad,"runner",{title:u.t("panel.sequenceInvalid",{eventId:bad.eventId}),rows:[]},"direct-stack-install-invalid");
  u.structured([bad],[],diags);
  u.panel([bad],"runner",[],[],[],diags);
  expect(publicChronicleCardDefinitionIds(bad)).toEqual([]);
  expect(publicChronicleCardDefinitionIds(chronicleSequencePresentation([bad],u.cards,"de").present(bad))).toEqual([]);
 }
},60_000);
