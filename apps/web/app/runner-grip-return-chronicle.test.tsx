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
import {runnerGripReturnFixture,gripReturnAction,gripReturnApply,type GripReturnSource} from "../../../packages/engine/src/test-fixtures/runner-grip-return";

const locales=["de","en","fr"] as const,sides=["runner","corp","observer"] as const,modes=["simple","medium","full"] as const;
type Locale=typeof locales[number];type Side=typeof sides[number];
type Row={key:string,text:string,cardDefinitionIds:number[],pending?:true};
type D={event:PublicGameEvent,code:"invalid_part"|"invalid_receipt"|"duplicate_receipt"|"step_gap"|"missing_start"};
type Badge={clicks:number,start:number,end:number};
type L={title:string,rows:Row[],badge?:Badge};
type Profile={source:GripReturnSource,zone:"heap"|"hosted_on_source",credits:number,target:number,ordinal:number};
const row=(key:string,text:string,ids:number[]=[],pending=false):Row=>({key,text,cardDefinitionIds:ids,...(pending&&{pending:true})});
const mutate=(e:PublicGameEvent,changes:Partial<PublicGameEvent["publicPayload"]>)=>({...e,publicPayload:{...e.publicPayload,...changes}});
// Intentionally malformed external wire objects bypass static payload typing;
// the production reader is responsible for rejecting them, not this fixture.
const malformedWire=(e:PublicGameEvent,changes:Record<string,unknown>):PublicGameEvent=>JSON.parse(JSON.stringify({...e,publicPayload:{...e.publicPayload,...changes}})) as PublicGameEvent;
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
 const head=(p: Profile)=>t("resultList.activated",{source:card(p.source)});
 const paid=(p: Profile)=>row("gripReturn:paid",t("resultList.paid",{amount:p.credits}));
 const moved=(p: Profile)=>row("gripReturn:moved",t("resultList.runnerGripReturned",{card:card(p.target),zone:p.zone}),[p.target]);
 const badge=(p: Profile):Badge=>({clicks:1,start:p.ordinal,end:p.ordinal});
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
 return {t,cards,card,head,paid,moved,badge,structured,panel,direct,renderMarkup:v.renderMarkup};
}

const profile=(source:GripReturnSource,target=281,ordinal=1):Profile=>({
 source,zone:source===377?"heap":"hosted_on_source",credits:source===377?1:0,target,ordinal,
});
it.each(locales)("Grip return: native atomary receipts, separate actual uses, JSON/replay, and private twins (%s)",locale=>{
 for(const source of [377,343] as const){
  for(const sameDefinition of [false,true]){
   const f=runnerGripReturnFixture(source,0,sameDefinition),first=profile(source,sameDefinition?248:281),second=profile(source,248,2);
   expect(f.after.runner.credits).toBe(f.before.runner.credits-first.credits);
   expect(f.completed.runner.credits).toBe(f.before.runner.credits-first.credits-second.credits);
   expect(f.completed.runner.clicks).toBe(f.before.runner.clicks-2);
   expect(f.after.runner.grip[0]).toBe(f.targets[1]);
   expect(f.completed.runner.grip.slice(0,2)).toEqual([f.targets[0],f.targets[1]]);
   const r=replay(f.before,f.completed);
   for(const side of sides){
    const u=ui(locale,side),es=project(f.completed,f.before,side),rs=project(r,f.before,side);
    expect(es).toEqual(rs);expect(es).toHaveLength(2);
    expect(es.map(e=>e.publicPayload.returnedCardDefinitionId)).toEqual([first.target,second.target]);
    const [opening,completion]=es as [PublicGameEvent,PublicGameEvent];
    const l1={title:u.head(first),rows:[u.paid(first),u.moved(first)],badge:u.badge(first)};
    const l2={title:u.head(second),rows:[u.paid(second),u.moved(second)],badge:u.badge(second)};
    u.structured(es,[l1,l2]);u.panel(es,[...l2.rows,...l1.rows],[l2.title,l1.title],[l2.badge,l1.badge],[],rs);
    u.direct(opening,l1);u.direct(completion,l2);
    u.structured(wire(es),[l1,l2]);u.panel(wire(es),[...l2.rows,...l1.rows],[l2.title,l1.title],[l2.badge,l1.badge]);
    // Atomic completion has no preceding selection dependency: a cut with
    // just the second current event remains fully valid.
    u.structured([completion],[l2]);u.panel([completion],l2.rows,[l2.title],[l2.badge]);
    for(const [e,p] of [[opening,first],[completion,second]] as const){
     expect(new Set(publicChronicleCardDefinitionIds(e))).toEqual(new Set([p.source,p.target]));
     const own=JSON.stringify(e.publicPayload.runnerGripReturnLocal);
     for(const id of [f.sourceCardId,...f.targets,f.twinId])expect(own).not.toContain(id);
    }
   }
  }
  // Controlled hidden twins: only an unrelated concealed Grip definition differs.
  // Both return actions themselves are real native offered actions.
  const a=runnerGripReturnFixture(source,1),b=runnerGripReturnFixture(source,2);
  expect(a.before.cardInstances[a.twinId]!.definitionId).toBe(596);
  expect(b.before.cardInstances[b.twinId]!.definitionId).toBe(588);
  for(const side of sides){
   const u=ui(locale,side),left=project(a.completed,a.before,side),right=project(b.completed,b.before,side);
   expect(left).toEqual(right);
   const p1=profile(source),p2=profile(source,248,2);
   u.panel(right,[u.paid(p2),u.moved(p2),u.paid(p1),u.moved(p1)],[u.head(p2),u.head(p1)],[u.badge(p2),u.badge(p1)],[],left);
   for(const event of right)expect(publicChronicleCardDefinitionIds(event)).not.toContain(588);
   for(const event of left)expect(publicChronicleCardDefinitionIds(event)).not.toContain(596);
  }
 }
},60_000);

it.each(locales)("Grip return: atomic cut, gap, duplicate delivery, conflicting delivery, revisions, partial catalog (%s)",locale=>{
 for(const source of [377,343] as const){
  const f=runnerGripReturnFixture(source),p1=profile(source),p2=profile(source,248,2);
  const gain=getLegalActions(f.after,"runner").find(action=>action.type==="gain_credit")!;
  expect(gain).toBeDefined();
  const afterGain=gripReturnApply(f.after,gain.actionId);
  const second=gripReturnAction(afterGain,f.sourceCardId)!;
  const afterGap=gripReturnApply(afterGain,second.actionId),gapReplay=replay(f.before,afterGap);
  for(const side of sides){
   const u=ui(locale,side),[a,b]=project(f.completed,f.before,side) as [PublicGameEvent,PublicGameEvent];
   const r1=[u.paid(p1),u.moved(p1)],r2=[u.paid(p2),u.moved(p2)],l1={title:u.head(p1),rows:r1,badge:u.badge(p1)},l2={title:u.head(p2),rows:r2,badge:u.badge(p2)};
   const duplicate=wire([a,b,b]);expect(chronicleDeliveries(duplicate)).toMatchObject({events:wire([a,b])});
   u.panel(duplicate,[...r2,...r1],[l2.title,l1.title],[l2.badge,l1.badge]);
   const conflict=mutate(b,{returnedCount:2});
   expect(chronicleDeliveries([a,b,conflict]).diagnostic).toEqual({...publicEventIdentity(conflict),code:"conflicting_delivery"});
   u.panel([a,b,conflict],[],[],[],[],undefined,"conflicting_delivery");
   const revised=[a,{...b,historyRevision:1}];
   u.structured(revised,[l1,l2]);u.panel(revised,[...r2,...r1],[l2.title,l1.title],[l2.badge,l1.badge]);
   expect(chronicleDeliveries([a,b,revised[1]!]).diagnostic).toEqual({...publicEventIdentity(revised[1]!),code:"ambiguous_history"});
   u.panel([a,b,revised[1]!],[],[],[],[],undefined,"ambiguous_history");
   // Actual three-action game path with an intervening gain-credit action.
   // The supplied display window omits only that middle event; both atomic
   // return receipts remain complete and their genuine ordinal 1 / 3 survives.
   const [g1,middle,g3]=project(afterGap,f.before,side) as [PublicGameEvent,PublicGameEvent,PublicGameEvent];
   expect(middle.type).toBe("gain_credit");
   const replayed=project(gapReplay,f.before,side);
   const p3=profile(source,248,3),r3=[u.paid(p3),u.moved(p3)],l3={title:u.head(p3),rows:r3,badge:u.badge(p3)};
   u.structured([g1,g3],[l1,l3]);u.panel([g1,g3],[...r3,...r1],[l3.title,l1.title],[l3.badge,l1.badge],[],[replayed[0]!,replayed[2]!]);
   // A reduced presentation catalog neither invents a title nor loses the
   // already proven public card reference.
   for(const omitted of [p1.target,p1.source]){
    const v=presentation(listPublicCardViews().filter(c=>c.cardDefinitionId!==omitted),locale,side),t=v.translate;
    const rows=[u.paid(p1),row("gripReturn:moved",t("resultList.runnerGripReturned",{card:omitted===p1.target?t("card.unknown"):u.card(p1.target),zone:p1.zone}),[p1.target])];
    const head=t("resultList.activated",{source:omitted===p1.source?t("card.unknown"):u.card(p1.source)});
    const item=v.show(a);expect({title:item.title,rows:item.resultLines}).toEqual({title:head,rows});
    expect(publicChronicleCardDefinitionIds(a)).toContain(omitted);
    for(const mode of modes){
     const html=v.renderMarkup([a],mode);
     expect(markupElementTexts(html,"li",undefined,true)).toEqual(rows.map(r=>r.text));
     expect(markupElementTexts(html,"strong",undefined,true)).toEqual([head]);
     expect(badges(html)).toEqual([t("actionUse.single",{start:1})]);
     expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual([]);
    }
   }
  }
 }
},60_000);

it.each(locales)("Grip return: synthetic damaged current receipts, proven independent facts and alias privacy (%s)",locale=>{
 for(const source of [377,343] as const){
  const f=runnerGripReturnFixture(source),p=profile(source);
  for(const side of sides){
   const u=ui(locale,side),event=project(f.after,f.before,side)[0]!;
   const paid=u.paid(p),move=u.moved(p),action=u.badge(p),full=[paid,move];
   const subject=u.t(side==="runner"?"actor.you":"actor.runner"),
     actionTitle=u.t("event.abilityUsed",{subject,card:u.card(p.source)}),
     unknownTitle=u.t("event.abilityUsed",{subject,card:u.t("card.unknown")});
   function broken(e:PublicGameEvent,rows:Row[],head:string,badge?:Badge,codes:D["code"][]=["invalid_receipt"]){
    const diags=codes.map(code=>({event:e,code}));
    u.structured([e],[],diags);
    u.direct(e,{title:u.t("panel.sequenceInvalid",{eventId:e.eventId}),rows,...(badge&&{badge})},"runner-grip-return-invalid",head);
    u.panel([e],rows,[head],badge?[badge]:[],diags);
   }
   broken(mutate(event,{chronicleParts:[]}),full,actionTitle,action,["invalid_part"]);
   const {runnerGripReturnLocal:_missingLocal,...withoutLocal}=event.publicPayload;
   const missingLocal={...event,publicPayload:withoutLocal};
   broken(missingLocal,full,actionTitle,action);
   broken(mutate(event,{runnerGripReturnLocal:{...event.publicPayload.runnerGripReturnLocal!,unrelatedMalformedField:true} as NonNullable<typeof event.publicPayload.runnerGripReturnLocal>}),full,actionTitle,action);
   const noWitness=mutate(missingLocal,{chronicleParts:[]});
   const noWitnessDiag:D[]=[{event:noWitness,code:"invalid_part"}];
   u.structured([noWitness],[],noWitnessDiag);
   u.direct(noWitness,{title:u.t("panel.sequenceInvalid",{eventId:noWitness.eventId}),rows:[]},"runner-grip-return-invalid");
   u.panel([noWitness],[],[],[],noWitnessDiag);
   expect(publicChronicleCardDefinitionIds(noWitness)).toEqual([]);
   const part=event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="runnerGripReturn")!;
   broken(mutate(event,{chronicleParts:[part,part]}),full,actionTitle,action,["duplicate_receipt","invalid_receipt"]);
   broken(mutate(event,{targets:{...event.publicPayload.targets,actor:"runner"}}),full,actionTitle,action);
   broken(malformedWire(event,{amounts:{...event.publicPayload.amounts,actionType:"activated_card_ability"}}),full,actionTitle,action);
   for(const loc of ["flat","targets","amounts"] as const){
    for(const id of [p.target,596]){
     // These aliases are not emitted by this existing native owner. Even
     // an equal value cannot legitimise a fake second result or disclose a card.
     for(const key of ["targetDefinitionId","returnedDefinitionId","returnedDefinitionIds"] as const){
      const value=key==="returnedDefinitionIds"?String(id):id;
      const e=malformedWire(event,loc==="flat"?{[key]:value}:loc==="targets"?{targets:{...event.publicPayload.targets,[key]:value}}:{amounts:{...event.publicPayload.amounts,[key]:value}});
      broken(wire([e])[0]!,full,actionTitle,action);
      if(id!==p.target)expect(publicChronicleCardDefinitionIds(e)).not.toContain(id);
     }
    }
    const forgedTitle=malformedWire(event,loc==="flat"?{sourceTitle:u.card(596)}:loc==="targets"?{targets:{...event.publicPayload.targets,sourceTitle:u.card(596)}}:{amounts:{...event.publicPayload.amounts,sourceTitle:u.card(596)}});
    broken(forgedTitle,full,actionTitle,action);
    expect(publicChronicleCardDefinitionIds(forgedTitle)).not.toContain(596);
    for(const mode of modes)expect(u.renderMarkup([forgedTitle],mode)).not.toContain(u.card(596));
    if(source===343){
     const e=malformedWire(event,loc==="flat"?{searchedZone:"runner_heap"}:loc==="targets"?{targets:{...event.publicPayload.targets,searchedZone:"runner_heap"}}:{amounts:{...event.publicPayload.amounts,searchedZone:"runner_heap"}});
     broken(e,full,actionTitle,action);
    }
   }
   // Source mutation in two mirrored witnesses is not enough to replace
   // the independently supplied actual source claim.
   const badSource=mutate(event,{sourceDefinitionId:596,cardDefinitionId:596,
      targets:{...event.publicPayload.targets,sourceDefinitionId:596},
      runnerGripReturnLocal:{...event.publicPayload.runnerGripReturnLocal!,sourceDefinitionId:596}});
   broken(badSource,full,unknownTitle,action);
   expect(publicChronicleCardDefinitionIds(badSource)).not.toContain(596);
   for(const mode of modes)expect(u.renderMarkup([badSource],mode)).not.toContain(u.card(596));
   const badTarget=mutate(event,{returnedCardDefinitionId:596,
      targets:{...event.publicPayload.targets,returnedCardDefinitionId:596},
      runnerGripReturnLocal:{...event.publicPayload.runnerGripReturnLocal!,receipt:{...event.publicPayload.runnerGripReturnLocal!.receipt,returnedDefinitionId:596}}});
   broken(badTarget,[paid],actionTitle,action);
   expect(publicChronicleCardDefinitionIds(badTarget)).not.toContain(596);
   for(const mode of modes)expect(u.renderMarkup([badTarget],mode)).not.toContain(u.card(596));
   // Valid zero payment is rendered once. A missing or contradictory
   // actual payment witness is *not* converted into an inferred zero.
   broken(mutate(event,{normalCreditsSpent:undefined}),[move],actionTitle,action);
   broken(mutate(event,{normalCreditsSpent:p.credits+1}),[move],actionTitle,action);
   for(const edit of [
     {actionCostClicks:2},
     {turnActionOrdinalStart:0},
     {turnActionOrdinalEnd:4},
     {targets:{...event.publicPayload.targets,turnActionOrdinalStart:1}},
     {amounts:{...event.publicPayload.amounts,turnActionOrdinalEnd:1}},
   ])broken(mutate(event,edit),full,actionTitle);
   const badCount=mutate(event,{returnedCount:2});
   broken(badCount,[paid],actionTitle,action);
   // A contradictory native destination may not drive another movement.
   broken(mutate(event,{destinationZone:"stack"}),[paid],actionTitle,action);

   // Controlled independently valid effects on a native event, not a played
   // same-action card-combination claim. Two equal visible effects have
   // separate effectIds and stay distinct on both valid and damaged primaries.
   const effects=[
    ...[0,1].map(effectId=>({effectId,kind:"add_hosted_credits" as const,side:"corp" as const,
     visibility:"public" as const,sourceDefinitionId:223,amount:3,reason:"synthetic independent"})),
    {effectId:2,kind:"trash_card" as const,side:"corp" as const,visibility:"public" as const,
      sourceDefinitionId:223,cardDefinitionId:491,amount:1,reason:"synthetic different movement"},
    {effectId:3,kind:"lose_credits" as const,side:"corp" as const,visibility:"public" as const,
      sourceDefinitionId:223,amount:2,reason:"synthetic independent payment"},
   ];
   const effectTitle=locale==="de"?"3 Credits auf "+u.card(223)+" gelegt.":locale==="en"?"Added 3 credits to "+u.card(223)+".":"3 crédits placés sur "+u.card(223)+".";
   const trashTitle=u.t("effect.namedCardTrashedBySource",{subject:u.t(side==="corp"?"actor.you":"actor.corp"),source:u.card(223),card:u.card(491)});
   const paymentTitle=u.t("effect.creditsLost",{subject:u.t(side==="corp"?"actor.you":"actor.corp"),source:u.card(223),amount:2});
   const valid=mutate(event,{resolvedEffects:effects,creditChanges:[...(event.publicPayload.creditChanges??[]),{side:"corp",before:5,after:3}]}),bad=mutate(valid,{chronicleParts:[]});
   expect(chronicleSequencePresentation([valid],u.cards,locale).present(valid).publicPayload.resolvedEffects).toEqual(effects);
   u.structured([valid],[{title:u.head(p),rows:full,badge:action}]);
   u.panel([valid],full,[paymentTitle,trashTitle,effectTitle,effectTitle,u.head(p)],[action]);
   u.structured([bad],[],[{event:bad,code:"invalid_part"}]);
   u.panel([bad],full,[paymentTitle,trashTitle,effectTitle,effectTitle,actionTitle],[action],[{event:bad,code:"invalid_part"}]);
   expect(new Set(publicChronicleCardDefinitionIds(bad))).toEqual(new Set([223,491,p.source,p.target]));
  }
 }
},60_000);

// N1 regression: real native return, followed only by synthetic damage to its
// already projected public wire receipt. Neither damaged copy is a native result.
const innerWitnessCases=locales.flatMap(locale=>([377,343] as const).flatMap(source=>(["local","part"] as const).flatMap(stage=>(["paidCredits","returnedDefinitionId"] as const).map(field=>({locale,source,stage,field})))));
it.each(innerWitnessCases)("Grip return N1: missing $stage field $field retains separate evidence ($source/$locale)",({locale,source,stage,field})=>{
  const f=runnerGripReturnFixture(source);
  for(const side of sides){
   const u=ui(locale,side),events=project(f.completed,f.before,side);
   const p=profile(source,248,2),completion=events[1]!;
   const full=[u.paid(p),u.moved(p)],action=u.badge(p);
   const subject=u.t(side==="runner"?"actor.you":"actor.runner"),
     actionTitle=u.t("event.abilityUsed",{subject,card:u.card(p.source)});
   const effects=[
    ...[0,1].map(effectId=>({effectId,kind:"add_hosted_credits" as const,side:"corp" as const,
     visibility:"public" as const,sourceDefinitionId:223,amount:3,reason:"synthetic independent"})),
    ...[2,3].map(effectId=>({effectId,kind:"trash_card" as const,side:"corp" as const,visibility:"public" as const,
     sourceDefinitionId:223,cardDefinitionId:491,amount:1,reason:"synthetic independent movement"})),
    ...[4,5].map(effectId=>({effectId,kind:"lose_credits" as const,side:"corp" as const,visibility:"public" as const,
     sourceDefinitionId:223,amount:2,reason:"synthetic independent payment"})),
   ];
   const effectTitle=locale==="de"?"3 Credits auf "+u.card(223)+" gelegt.":locale==="en"?"Added 3 credits to "+u.card(223)+".":"3 crédits placés sur "+u.card(223)+".";
   const trashTitle=u.t("effect.namedCardTrashedBySource",{subject:u.t(side==="corp"?"actor.you":"actor.corp"),source:u.card(223),card:u.card(491)});
   const paymentTitle=u.t("effect.creditsLost",{subject:u.t(side==="corp"?"actor.you":"actor.corp"),source:u.card(223),amount:2});
   const independentHeads=[paymentTitle,paymentTitle,trashTitle,trashTitle,effectTitle,effectTitle];
   // The second current action is a valid atomic crop, with actual badge 2.
   // Equal independent effects are distinct by effectId, not amount or card.
   const withEffects=mutate(completion,{resolvedEffects:effects,creditChanges:[...(completion.publicPayload.creditChanges??[]),{side:"corp",before:5,after:1}]});
   const e=wire([withEffects])[0]!;
   const payload=e.publicPayload as unknown as {
    runnerGripReturnLocal:{receipt:Record<string,unknown>},
    chronicleParts:{receipt:Record<string,unknown>}[],
   };
   delete (stage==="local"?payload.runnerGripReturnLocal.receipt:payload.chronicleParts[0]!.receipt)[field];
   const diags:D[]=[...(stage==="part"?[{event:e,code:"invalid_part" as const}]:[]),{event:e,code:"invalid_receipt"}];
   u.structured([e],[],diags);
   u.direct(e,{title:u.t("panel.sequenceInvalid",{eventId:e.eventId}),rows:full,badge:action},"runner-grip-return-invalid",actionTitle);
   u.panel([e],full,[...independentHeads,actionTitle],[action],diags);
   expect(new Set(publicChronicleCardDefinitionIds(e))).toEqual(new Set([223,491,p.source,p.target]));
  }
},60_000);
