import {listPublicCardViews} from "@netgrid/cards/server";
import {getPlayerView,replayEvents,hashState,getLegalActions} from "@netgrid/engine";
import {publicEventIdentity,type GameState,type PublicGameEvent} from "@netgrid/shared";
import {parseFragment,type DefaultTreeAdapterTypes} from "parse5";
import {expect,it} from "vitest";
import {presentation} from "../test-utils/chronicle-run-start";
import {markupAttributes,markupElementTexts} from "../test-utils/markup";
import {chronicleSequencePresentation} from "../features/chronicle/model/sequence-presentation";
import {formatChronicleResultList} from "../features/chronicle/model/result-list";
import {chronicleDeliveries} from "../features/chronicle/model/chronicle-deliveries";
import {publicChronicleCardDefinitionIds} from "../features/chronicle/chronicle-public-card-ids";
import {projectEngineEventToPublicEvent} from "../../server/src/event-projection";
import {spectatorEvent} from "../../server/src/spectator-view";
import {corpArchivesRecoveryFixture,corpArchivesRecoveryPosition,recoveryApply,recoveryChoice,type RecoverySource} from "../../../packages/engine/src/test-fixtures/corp-archives-recovery";

const locales=["de","en","fr"] as const,sides=["runner","corp","observer"] as const,modes=["simple","medium","full"] as const;
type Locale=typeof locales[number];type Side=typeof sides[number];
type Row={key:string,text:string,cardDefinitionIds:number[],pending?:true};
type D={event:PublicGameEvent,code:"invalid_part"|"invalid_receipt"|"duplicate_receipt"|"step_gap"|"missing_start"};
type Badge={clicks:number,start:number,end:number};
type L={title:string,rows:Row[],badge?:Badge};
type Profile={source:number,filter:"all"|"ice"|"upgrade",any:boolean,activated:boolean,public:boolean,credits:number,clicks:number,ordinal:number,host?:number,movedCount:number,ids:number[]};
const row=(key:string,text:string,ids:number[]=[],pending=false):Row=>({key,text,cardDefinitionIds:ids,...(pending&&{pending:true})});
const mutate=(e:PublicGameEvent,changes:Partial<PublicGameEvent["publicPayload"]>)=>({...e,publicPayload:{...e.publicPayload,...changes}});
const wire=(events:PublicGameEvent[]):PublicGameEvent[]=>JSON.parse(JSON.stringify(events));
function badges(html:string):string[]{
 const walk=(nodes:DefaultTreeAdapterTypes.ChildNode[]):string[]=>nodes.flatMap(node=>{
  if(!("tagName" in node))return [];
  const attr=(name:string)=>node.attrs.find(a=>a.name===name)?.value;
  return [...(attr("role")==="img"&&attr("tabindex")==="0"?[attr("aria-label")??"<unlabelled>"]:[]),...walk(node.childNodes)];
 });return walk(parseFragment(html).childNodes);
}
function project(state:GameState,initial:GameState,side:Side){
 return (side==="observer"?state.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(state,side).publicEvents).filter(e=>e.stateVersionAfter>initial.stateVersion);
}
function replay(initial:GameState,state:GameState){
 const r=replayEvents(initial,state.eventLog.slice(initial.eventLog.length));expect(r.ok).toBe(true);
 expect(r.actualFinalStateHash).toBe(hashState(state));return r.state;
}
function ui(locale:Locale,side:Side){
 const v=presentation(listPublicCardViews(),locale,side),t=v.translate,cards=v.cardPresentationsById;
 const card=(id:number)=>cards[id]!.title;
 const badgeText=(b:Badge)=>b.start===b.end?t("actionUse.single",{start:b.start}):t("actionUse.range",{start:b.start,end:b.end});
 const action=(b:Badge)=>({...b,label:b.start===b.end?String(b.start):b.start+"-"+b.end,title:badgeText(b)});
 const diagText=(d:D)=>t(d.code==="step_gap"?"panel.sequenceGap":d.code==="missing_start"?"panel.sequenceStartMissing":"panel.sequenceInvalid",{eventId:d.event.eventId});
 const head=(p:Profile)=>t(p.activated?"resultList.activated":"resultList.played",{source:card(p.source)});
 const source=(p:Profile)=>t("resultList.source",{source:card(p.source)});
 const paid=(p:Profile)=>p.credits>0?[row("archivesRecovery:paid",t("resultList.paid",{amount:p.credits}))]:[];
 const host=(p:Profile)=>p.host===undefined?[]:[row("archivesRecovery:host",t("resultList.archivesRecoveryHosted",{host:card(p.host)}),[p.host])];
 const progress=(p:Profile)=>row("archivesRecovery:progress",t(p.any?"resultList.archivesRecoverySelectAny":"resultList.archivesRecoverySelect",{filter:p.filter}),[],true);
 const moved=(p:Profile)=>row("archivesRecovery:moved",p.movedCount===0?t("resultList.archivesRecoveryNone"):p.public
   ?t("resultList.archivesRecoveryRevealed",{count:p.movedCount,cards:p.ids.map(card).join(", ")})
   :t("resultList.archivesRecoveryMoved",{count:p.movedCount}),p.public?p.ids:[]);
 const badge=(p:Profile):Badge=>({clicks:p.clicks,start:p.ordinal,end:p.ordinal+p.clicks-1});
 function structured(events:PublicGameEvent[],expected:L[],diags:D[]=[]){
  const result=chronicleSequencePresentation(events,cards,locale);
  expect(result.diagnostics).toEqual(diags.map(d=>({...publicEventIdentity(d.event),code:d.code})));
  expect([...result.resultLists.listsByAnchor.values()].flat().map(g=>{
   const item=formatChronicleResultList(g,cards,t);return {title:item.title,rows:item.resultLines??[],actionUse:item.actionUse};
  })).toEqual(expected.map(l=>({title:l.title,rows:l.rows,actionUse:l.badge===undefined?undefined:action(l.badge)})));
 }
 function panel(events:PublicGameEvent[],rows:Row[],heads:string[],badgesExpected:Badge[],diags:D[]=[],replayed?:PublicGameEvent[],history?:"conflicting_delivery"|"ambiguous_history"){
  for(const mode of modes){
   const html=v.renderMarkup(events,mode);
   expect(markupElementTexts(html,"li",undefined,true)).toEqual(rows.map(r=>r.text));
   expect(markupElementTexts(html,"strong",undefined,true)).toEqual(heads);
   expect(badges(html)).toEqual(badgesExpected.map(badgeText));
   expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual(diags.map(d=>d.code));
   for(const d of diags)expect(markupElementTexts(html,"p",{name:"data-chronicle-diagnostic",value:d.code},true)).toEqual(diags.filter(x=>x.code===d.code).map(diagText));
   expect(markupAttributes(html,"article","data-chronicle-diagnostic")).toEqual([]);
   expect(markupAttributes(html,"li","data-chronicle-diagnostic")).toEqual([]);
   expect(markupAttributes(html,"p","data-chronicle-error")).toEqual(history?[history]:[]);
   if(history)expect(markupElementTexts(html,"p",{name:"data-chronicle-error",value:history},true)).toEqual([t("panel.historyConflict")]);
   if(replayed)expect(v.renderMarkup(replayed,mode)).toBe(html);
  }
 }
 function direct(event:PublicGameEvent,expected:L,diagnostic?:string,description?:string){
  const item=v.show(event);
  expect(item.title).toBe(expected.title);expect(item.resultLines??[]).toEqual(expected.rows);
  expect(item.diagnostic).toBe(diagnostic);
  expect(item.actionUse).toEqual(expected.badge===undefined?undefined:action(expected.badge));
  if(description!==undefined)expect(item.description).toBe(description);
 }
 return {t,cards,card,head,source,paid,host,progress,moved,badge,structured,panel,direct};
}
type NativeCase={initial:GameState,opened:GameState,completed:GameState,replayInitial?:GameState};
function nativeCase(locale:Locale,side:Side,f:NativeCase,p:Profile){
 const u=ui(locale,side),rOpen=replay(f.replayInitial??f.initial,f.opened),rEnd=replay(f.replayInitial??f.initial,f.completed);
 const opened=project(f.opened,f.initial,side),events=project(f.completed,f.initial,side),re=project(rEnd,f.initial,side);
 expect(opened).toEqual(project(rOpen,f.initial,side));expect(events).toEqual(re);
 expect(events.map(e=>e.publicPayload.corpArchivesRecoveryPhase)).toEqual(["opened","completed"]);
 expect(f.initial.corp.credits-f.completed.corp.credits).toBe(p.credits);
 expect(f.initial.corp.clicks-f.completed.corp.clicks).toBe(p.clicks);
 const [first,final]=events as [PublicGameEvent,PublicGameEvent],progress=[...u.paid(p),...u.host(p),u.progress(p)],complete=[...u.paid(p),...u.host(p),u.moved(p)],action=u.badge(p),head=u.head(p);
 // Genuine surcharge source stays visible independently of the already
 // accounted opening price and must not create another action badge.
 const heads=[...(!p.activated&&p.credits===2?[u.t("details.corpOperationSurcharge",{source:u.card(1264),amount:2})]:[]),head];
 u.structured(opened,[{title:head,rows:progress,badge:action}]);u.panel(opened,progress,heads,[action],[],project(rOpen,f.initial,side));
 u.direct(first,{title:head,rows:progress,badge:action});
 u.structured(events,[{title:head,rows:complete,badge:action}]);u.panel(events,complete,heads,[action],[],re);
 u.structured(wire(events),[{title:head,rows:complete,badge:action}]);u.panel(wire(events),complete,heads,[action]);
 const cut:D[]=[{event:final,code:"missing_start"}];
 u.structured([final],[{title:u.source(p),rows:[u.moved(p)]}],cut);u.panel([final],[u.moved(p)],[u.source(p)],[],cut);u.direct(final,{title:u.source(p),rows:[u.moved(p)]});
 expect(final.publicPayload.archivesRevealDefinitionIds).toBe(p.public?p.ids.join(","):undefined);
 expect(final.publicPayload.archivesRevealCount).toBe(p.public?p.movedCount:undefined);
 for(const e of events)expect(JSON.stringify(e.publicPayload.corpArchivesRecoveryLocal)).not.toMatch(/privatePayload|selectedCardIds|sourceCardInstanceId|candidateIds|agendaId/);
 return {u,events,first,final,progress,complete,action,head};
}

const profile=(source:RecoverySource,hosted=false,zero=false):Profile=>({
 source,filter:source===508?"all":source===1014?"upgrade":"ice",any:source===22,
 activated:source===1008||source===1014,public:source!==508,
 credits:source===1008||source===1014?1:0,clicks:source===22?2:1,ordinal:1,
 ...(hosted&&{host:1003}),
 movedCount:zero?0:source===22?2:1,
 ids:source===508||zero?[]:source===1014?[564]:source===1008?[491]:[491,492],
});
it.each(locales)("Archives→HQ: four actual profiles, both operations origins, ordered full displays and replay (%s)",locale=>{
 for(const [source,hosted,selection,surcharge] of [[508,false,undefined,false],[508,true,undefined,false],[22,false,undefined,false],[22,true,undefined,false],[22,false,[],false],[22,true,[],false],[1008,false,undefined,false],[1014,false,undefined,false],[508,false,[0],true]] as const){
  const f=corpArchivesRecoveryFixture(source,hosted,selection===undefined?undefined:[...selection],surcharge);
  const p={...profile(source,hosted,selection!==undefined&&selection.length===0),...(surcharge&&{credits:2}),ordinal:(f.before.turnActionsSpent??0)+1};
  expect(f.selectedDefinitions).toEqual(p.public?p.ids:[596]);
  for(const side of sides)nativeCase(locale,side,{initial:f.before,opened:f.opened,completed:f.completed,replayInitial:f.initial},p);
 }
},60_000);

it.each(locales)("Archives→HQ: concealed real twins and two actual activations; missing start and gap (%s)",locale=>{
 const one=corpArchivesRecoveryFixture(508,false,[0]),two=corpArchivesRecoveryFixture(508,false,[1]);
 expect(one.selectedDefinitions).toEqual([596]);expect(two.selectedDefinitions).toEqual([588]);
 for(const side of sides){
  const a=project(one.completed,one.before,side),b=project(two.completed,two.before,side),p=profile(508),u=ui(locale,side);
  expect(a).toEqual(b);
  expect(publicChronicleCardDefinitionIds(a[1]!)).not.toContain(596);expect(publicChronicleCardDefinitionIds(b[1]!)).not.toContain(588);
  u.structured(b,[{title:u.head(p),rows:[u.moved(p)],badge:u.badge(p)}]);
  u.panel(b,[u.moved(p)],[u.head(p)],[u.badge(p)],[],a);
 }
 // Prepared unscripted two-use position: only setup clicks are bounded to the
 // normal capacity. Both activations and both selections use actual offers.
 const f=corpArchivesRecoveryPosition(1008);f.before.corp.clicks=3;
 const initial=structuredClone(f.before);
 const offer=(s:GameState)=>getLegalActions(s,"corp").find(a=>a.type==="trigger_ability"&&a.source===f.source)!;
 const firstOpen=recoveryApply(initial,offer(initial).actionId),firstEnd=recoveryChoice(firstOpen,[f.targets[0]!]);
 const secondOpen=recoveryApply(firstEnd,offer(firstEnd).actionId),end=recoveryChoice(secondOpen,[f.targets[1]!]),r=replay(initial,end);
 const p1=profile(1008),p2={...p1,ordinal:2,ids:[492]};
 expect(initial.corp.credits-end.corp.credits).toBe(2);expect(initial.corp.clicks-end.corp.clicks).toBe(2);
 for(const side of sides){
  const u=ui(locale,side),es=project(end,initial,side),rs=project(r,initial,side),rows1=[...u.paid(p1),u.moved(p1)],rows2=[...u.paid(p2),u.moved(p2)];
  expect(es).toEqual(rs);expect(es.map(e=>e.publicPayload.corpArchivesRecoveryPhase)).toEqual(["opened","completed","opened","completed"]);
  const list1={title:u.head(p1),rows:rows1,badge:u.badge(p1)},list2={title:u.head(p2),rows:rows2,badge:u.badge(p2)};
  u.structured(es,[list1,list2]);u.panel(es,[...rows2,...rows1],[u.head(p2),u.head(p1)],[u.badge(p2),u.badge(p1)],[],rs);
  const clipped=es.slice(1),missing:D[]=[{event:es[1]!,code:"missing_start"}];
  u.structured(clipped,[{title:u.source(p1),rows:[u.moved(p1)]},list2],missing);
  u.panel(clipped,[...rows2,u.moved(p1)],[u.head(p2),u.source(p1)],[u.badge(p2)],missing);
  const gap=[es[0]!,es[1]!,es[3]!],diags:D[]=[{event:es[3]!,code:"step_gap"}];
  u.structured(gap,[list1,{title:u.source(p2),rows:[u.moved(p2)]}],diags);
  u.panel(gap,[u.moved(p2),...rows1],[u.source(p2),u.head(p1)],[u.badge(p1)],diags);
 }
},60_000);

it.each(locales)("Archives→HQ: scoped invalid aliases, mirrors, local facts, independent equal effects, delivery and revisions (%s)",locale=>{
 for(const source of [508,22,1008,1014] as const){
  const f=corpArchivesRecoveryFixture(source,false),p=profile(source);
  for(const side of sides){
   const u=ui(locale,side),[opening,final]=project(f.completed,f.before,side) as [PublicGameEvent,PublicGameEvent];
   const progress=[...u.paid(p),...u.host(p),u.progress(p)],local=[u.moved(p)],full=[...u.paid(p),...u.host(p),...local];
   const head=u.head(p),action=u.badge(p),subject=u.t(side==="corp"?"actor.you":"actor.corp"),choice=u.t("event.choiceResolved",{subject});
   function broken(e:PublicGameEvent,rows:Row[],heads:string[],badges:Badge[]=[],codes:D["code"][]=["invalid_receipt"]){
    const diags=codes.map(code=>({event:e,code}));
    u.structured([e],[],diags);u.direct(e,{title:u.t("panel.sequenceInvalid",{eventId:e.eventId}),rows,...(badges[0]&&{badge:badges[0]})},"corp-archives-recovery-invalid",e.type==="resolve_choice"?undefined:heads[0]);
    u.panel([e],rows,heads,badges,diags);
   }
   const openedList={title:head,rows:progress,badge:action};
   u.structured([opening,final],[{title:head,rows:full,badge:action}]);u.panel([opening,final],full,[head],[action]);
   const actionTitle=u.t(p.activated?"event.abilityUsed":"event.cardPlayed",{subject,card:u.card(p.source)});
   const unknownTitle=u.t(p.activated?"event.abilityUsed":"event.cardPlayed",{subject,card:u.t("card.unknown")});
   for(const e of [mutate(opening,{targets:{...opening.publicPayload.targets,actor:"runner"}}),
       mutate(opening,{targets:{...opening.publicPayload.targets,actionType:"end_turn"}}),
       mutate(opening,{corpArchivesRecoveryPhase:"completed"}),
       mutate(opening,{choiceKind:"select_cards"}),
       mutate(opening,{eligibleCount:2}),
       mutate(opening,{corpOperationHostId:"private-host"}),
       mutate(opening,{movedCount:1})])
    broken(e,u.paid(p),[actionTitle],[action]);
   const falseSource=mutate(opening,{sourceDefinitionId:1033});
   broken(falseSource,u.paid(p),[unknownTitle],[action]);expect(publicChronicleCardDefinitionIds(falseSource)).not.toContain(1033);
   // Co-mutated source aliases still contradict the independently supplied
   // same-family part. They must not put an invented card in text or chips.
   const coherentFalseSource=mutate(opening,{sourceDefinitionId:1033,
      ...(p.activated?{}:{cardDefinitionId:1033}),
      targets:{...opening.publicPayload.targets,sourceDefinitionId:1033,...(p.activated?{}:{cardDefinitionId:1033})},
      corpArchivesRecoveryLocal:{...opening.publicPayload.corpArchivesRecoveryLocal!,sourceDefinitionId:1033}});
   broken(coherentFalseSource,u.paid(p),[unknownTitle],[action]);expect(publicChronicleCardDefinitionIds(coherentFalseSource)).not.toContain(1033);
   // Real credit payment and public source survive forged click/ordinal
   // metadata, but the badge itself cannot be reconstructed or invented.
   for(const malformedBadge of [
     mutate(opening,{actionCostClicks:9}),
     mutate(opening,{turnActionOrdinalStart:0}),
     mutate(opening,{turnActionOrdinalEnd:p.ordinal+p.clicks+1}),
     mutate(opening,{targets:{...opening.publicPayload.targets,turnActionOrdinalStart:p.ordinal}}),
     mutate(opening,{amounts:{...opening.publicPayload.amounts,turnActionOrdinalEnd:p.ordinal+p.clicks-1}}),
   ])broken(malformedBadge,u.paid(p),[actionTitle]);
   broken(mutate(opening,{normalCreditsSpent:p.credits+1}),[],[actionTitle],[action]);
   broken(mutate(opening,{chronicleParts:[]}),u.paid(p),[actionTitle],[action],["invalid_part"]);
   for(const loc of ["flat","targets","amounts"] as const)for(const id of [p.public?p.ids[0]!:596,1033]){
    // This alias is never emitted by the actual Archives-to-HQ owner.
    const changed=mutate(final,loc==="flat"?{publicRevealDefinitionId:id}:loc==="targets"?{targets:{...final.publicPayload.targets,publicRevealDefinitionId:id}}:{amounts:{...final.publicPayload.amounts,publicRevealDefinitionId:id}});
    const damaged=wire([changed])[0]!;
    broken(damaged,local,[choice]);
    if(!p.ids.includes(id))expect(publicChronicleCardDefinitionIds(damaged)).not.toContain(id);
    const diags:D[]=[{event:damaged,code:"invalid_receipt"}],complete=[opening,damaged];
    u.structured(complete,[openedList],diags);u.panel(complete,[...local,...progress],[choice,head],[action],diags);
    const revised=wire([opening,{...damaged,historyRevision:1}]),revisedDiags:D[]=[{event:revised[1]!,code:"invalid_receipt"}];
    u.structured(revised,[openedList],revisedDiags);u.panel(revised,[...local,...progress],[choice,head],[action],revisedDiags);
   }
   const leakedTarget=mutate(final,{targetCardDefinitionId:1033,targets:{...final.publicPayload.targets,targetCardDefinitionId:1033}});
   broken(leakedTarget,local,[choice]);expect(publicChronicleCardDefinitionIds(leakedTarget)).not.toContain(1033);
   const falseMovementSource=mutate(final,{sourceDefinitionId:1033,
      targets:{...final.publicPayload.targets,sourceDefinitionId:1033},
      corpArchivesRecoveryLocal:{...final.publicPayload.corpArchivesRecoveryLocal!,sourceDefinitionId:1033}});
   broken(falseMovementSource,[u.moved({...p,public:false,ids:[]})],[choice]);
   expect(publicChronicleCardDefinitionIds(falseMovementSource)).not.toContain(1033);
   for(const key of ["actor","actionType"] as const){
    const value=key==="actor"?"runner":"end_turn";
    broken(mutate(final,{targets:{...final.publicPayload.targets,[key]:value}}),local,[choice]);
   }
   broken(mutate(final,{chronicleParts:[]}),local,[choice],[],["invalid_part"]);
   const part=final.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="corpArchivesRecovery")!;
   broken(mutate(final,{chronicleParts:[part,part]}),local,[choice],[],["duplicate_receipt","invalid_receipt"]);
   const invalidCount=mutate(final,{archivesRevealCount:p.movedCount+1});
   // The independently proven number of moves remains even when public
   // reveal details conflict; never fabricate the additional count/identity.
   broken(invalidCount,[u.moved({...p,public:false,ids:[]})],[choice]);
   if(source===508){
    const forged=mutate(final,{archivesRevealCount:1,archivesRevealDefinitionIds:"596",archivesRevealTitles:"forged",
      corpArchivesRecoveryLocal:{...final.publicPayload.corpArchivesRecoveryLocal!,receipt:{...final.publicPayload.corpArchivesRecoveryLocal!.receipt,revealedDefinitionIds:[596],revealedTitles:["forged"]}} as NonNullable<typeof final.publicPayload.corpArchivesRecoveryLocal>});
    broken(forged,local,[choice]);expect(publicChronicleCardDefinitionIds(forged)).not.toContain(596);
   }
   const conflict=mutate(final,{movedCount:p.movedCount+1});
   const duplicate=wire([opening,final,final]);expect(chronicleDeliveries(duplicate)).toMatchObject({events:wire([opening,final])});
   u.panel(duplicate,full,[head],[action]);
   expect(chronicleDeliveries([opening,final,conflict]).diagnostic).toEqual({...publicEventIdentity(conflict),code:"conflicting_delivery"});
   u.panel([opening,final,conflict],[],[],[],[],undefined,"conflicting_delivery");
   const revised=[opening,{...final,historyRevision:1}];u.structured(revised,[{title:head,rows:full,badge:action}]);u.panel(revised,full,[head],[action]);
   expect(chronicleDeliveries([opening,final,revised[1]!]).diagnostic).toEqual({...publicEventIdentity(revised[1]!),code:"ambiguous_history"});
   u.panel([opening,final,revised[1]!],[],[],[],[],undefined,"ambiguous_history");
   // Controlled synthetic additional effects on an actual receipt, distinct
   // actual effect IDs deliberately share all other visible fields.
   const effects=[0,1].map(effectId=>({effectId,kind:"add_hosted_credits" as const,side:"corp" as const,visibility:"public" as const,sourceDefinitionId:223,amount:3,reason:"synthetic independent"}));
   const effectTitle=locale==="de"?"3 Credits auf "+u.card(223)+" gelegt.":locale==="en"?"Added 3 credits to "+u.card(223)+".":"3 crédits placés sur "+u.card(223)+".";
   const valid=mutate(final,{resolvedEffects:effects}),bad=mutate(valid,{chronicleParts:[]}),badDiag:D[]=[{event:bad,code:"invalid_part"}];
   expect(chronicleSequencePresentation([opening,valid],u.cards,locale).present(valid).publicPayload.resolvedEffects).toEqual(effects);
   u.structured([opening,valid],[{title:head,rows:full,badge:action}]);u.panel([opening,valid],full,[effectTitle,effectTitle,head],[action]);
   u.structured([bad],[],badDiag);u.panel([bad],local,[effectTitle,effectTitle,choice],[],badDiag);
   // Controlled damage: conflicting nested aliases of one owned field must
   // neither displace the real movement nor merge independent equal effects.
   const mirrors=mutate(valid,{targets:{...valid.publicPayload.targets,publicRevealDefinitionId:1033},
     amounts:{...valid.publicPayload.amounts,publicRevealDefinitionId:596}});
   const untouched=structuredClone(mirrors);
   const displayed=chronicleSequencePresentation([mirrors],u.cards,locale).present(mirrors).publicPayload;
   expect(displayed).not.toHaveProperty("publicRevealDefinitionId");
   expect(displayed.targets).not.toHaveProperty("publicRevealDefinitionId");
   expect(displayed.amounts).not.toHaveProperty("publicRevealDefinitionId");
   expect(displayed.resolvedEffects).toEqual(effects);
   broken(mirrors,local,[effectTitle,effectTitle,choice]);
   expect(publicChronicleCardDefinitionIds(mirrors)).not.toContain(1033);
   expect(publicChronicleCardDefinitionIds(mirrors)).not.toContain(596);
   expect(mirrors).toEqual(untouched);
  }
 }
},60_000);

// N1 F1: real Archives opening plus a synthetic unrelated Runner Local on its
// copied wire event. It neither owns this action nor proves a returned card.
it.each(locales)("Archives→HQ N1: foreign Runner Local cannot steal a proven Archives opening (%s)",locale=>{
 const f=corpArchivesRecoveryFixture(1008),p=profile(1008);
 for(const side of sides){
  const u=ui(locale,side),opening=project(f.opened,f.before,side)[0]!;
  const expectedRows=[...u.paid(p),...u.host(p),u.progress(p)],head=u.head(p),badge=u.badge(p);
  const event=wire([opening])[0]!;
  Object.assign(event.publicPayload,{runnerGripReturnLocal:{receipt:{paidCredits:999,paidClicks:999}}});
  const v=presentation(listPublicCardViews(),locale,side),direct=v.show(event);
  // Soft independent assertions let the RED log show direct, collector and
  // Panel outcomes without the first failure hiding other observations.
  expect.soft(direct.title).toBe(head);
  expect.soft(direct.resultLines).toEqual(expectedRows);
  expect.soft(direct.diagnostic).toBeUndefined();
  expect.soft(direct.actionUse).toEqual({...badge,label:"1",title:u.t("actionUse.single",{start:1})});
  expect.soft(new Set(publicChronicleCardDefinitionIds(event))).toEqual(new Set([1008]));
  for(const mode of modes){
   const html=v.renderMarkup([event],mode);
   expect.soft(markupElementTexts(html,"li",undefined,true)).toEqual(expectedRows.map(r=>r.text));
   expect.soft(markupElementTexts(html,"strong",undefined,true)).toEqual([head]);
   expect.soft(badges(html)).toEqual([u.t("actionUse.single",{start:1})]);
   expect.soft(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual([]);
  }
  expect.soft(chronicleSequencePresentation([event],u.cards,locale).diagnostics).toEqual([]);
 }
},60_000);

// A forged alias must not become public merely because the proven Archives
// owner survives a foreign Local. This is a copied public wire counterprobe.
it.each(locales)("Archives→HQ N1: foreign Runner aliases never expose an unproven card (%s)",locale=>{
 const f=corpArchivesRecoveryFixture(1008),p=profile(1008);
 for(const side of sides){
  const u=ui(locale,side),opening=project(f.opened,f.before,side)[0]!;
  const expectedRows=[...u.paid(p),...u.host(p),u.progress(p)],head=u.head(p),badge=u.badge(p);
  for(const scope of ["flat","targets","amounts"] as const){
   for(const key of ["returnedDefinitionId","returnedDefinitionIds"] as const){
    const event=wire([opening])[0]!;
    Object.assign(event.publicPayload,{runnerGripReturnLocal:{receipt:{paidCredits:999,paidClicks:999}}});
    const alias={[key]:key==="returnedDefinitionIds"?"596":596};
    Object.assign(event.publicPayload,scope==="flat"?alias:{[scope]:{...event.publicPayload[scope],...alias}});
    // A genuinely independent public result is not part of either primary.
    event.publicPayload.resolvedEffects=[{effectId:0,kind:"add_hosted_credits",visibility:"public",side:"corp",sourceDefinitionId:223,amount:3,reason:"synthetic independent"}];
    const effectTitle=locale==="de"?"3 Credits auf "+u.card(223)+" gelegt.":locale==="en"?"Added 3 credits to "+u.card(223)+".":"3 crédits placés sur "+u.card(223)+".";
    expect.soft(new Set(publicChronicleCardDefinitionIds(event))).toEqual(new Set([1008,223]));
    const projected=chronicleSequencePresentation([event],u.cards,locale).present(event);
    expect.soft(new Set(publicChronicleCardDefinitionIds(projected))).toEqual(new Set([1008,223]));
    u.structured([event],[{title:head,rows:expectedRows,badge}]);
    u.panel([event],expectedRows,[effectTitle,head],[badge]);
    for(const mode of modes)expect.soft(presentation(listPublicCardViews(),locale,side).renderMarkup([event],mode)).not.toContain(u.card(596));
   }
  }
 }
},60_000);
