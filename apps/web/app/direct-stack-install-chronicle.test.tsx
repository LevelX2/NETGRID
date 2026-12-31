import {listPublicCardViews} from "@netgrid/cards/server";
import {getLegalActions,getPlayerView,replayEvents,hashState} from "@netgrid/engine";
import {publicEventIdentity,type GameState,type PublicGameEvent} from "@netgrid/shared";
import {createTranslator} from "use-intl/core";
import {IntlProvider} from "use-intl/react";
import {renderToStaticMarkup} from "react-dom/server";
import {parseFragment,type DefaultTreeAdapterTypes} from "parse5";
import {expect,it} from "vitest";
import {directNormalInstallFixture} from "../../../packages/engine/src/test-fixtures/direct-stack-install-fixtures";
import {apply,offer,paid,pick,ready,search} from "../../../tests/chrysalid-matrix/recombinant-source-code/fixture";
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
type D={event:PublicGameEvent,code:"invalid_part"|"invalid_receipt"|"duplicate_receipt"|"step_gap"|"missing_start"};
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
 const render=(events:PublicGameEvent[],side:Side,detailMode:typeof modes[number])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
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
  if(selectionPart.receipt.kind!=="directStackInstall"||selectionPart.receipt.phase!=="selection"||!selection.publicPayload.directStackInstallLocal)throw Error("actual_return_receipt_required");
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
