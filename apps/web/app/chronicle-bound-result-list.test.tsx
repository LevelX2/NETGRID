import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { preparedIceFixture, measureIce, finishMeasurementReview, encounterMeasuredIce } from "../../../packages/engine/src/test-fixtures/prepared-ice-fixture";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, applyChoice, moveRunnerCardCopyToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, play, runnerDeck } from "../../../tests/maintenance-window/just-a-small-favor/fixture";
import { spectatorEvent } from "../../server/src/spectator-view";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { ChronicleEntry } from "../features/chronicle/ChronicleEntry";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditText, markupAttributes, markupElementTexts } from "../test-utils/markup";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatExposureReaction } from "../features/chronicle/model/result-list";
import type { ChronicleDetailMode } from "../features/settings/settings-model";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages={de,en,fr};
const locales=["de","en","fr"] as const;
const viewers=["runner","corp","observer"] as const;
const modes=["simple","medium","full"] as const;
type Locale=typeof locales[number];
type Viewer=typeof viewers[number];
const publicCards=listPublicCardViews();
function catalog(locale:Locale) {return Object.fromEntries(publicCards.map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));}
function translator(locale:Locale) {return createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}});}
function events(initial:GameState,state:GameState,side:Viewer):PublicGameEvent[] {
 const result=side==="observer"?state.eventLog.filter(event=>event.stateVersionAfter>initial.stateVersion).map(event=>spectatorEvent(projectEngineEventToPublicEvent(event))):
 getPlayerView(state,side).publicEvents.filter(event=>event.stateVersionAfter>initial.stateVersion);
 return JSON.parse(JSON.stringify(result));
}
function replay(initial:GameState,state:GameState) {
 const source=state.eventLog.slice(initial.eventLog.length);
 const checkpoints=source.map((event,index)=>{
  const result=replayEvents(initial,source.slice(0,index+1));
  expect(result.ok).toBe(true);expect(result.actualFinalStateHash).toBe(event.stateHashAfter);
  return result.state;
 });
 expect(hashState(checkpoints.at(-1)!)).toBe(hashState(state));return checkpoints;
}
function render(input:PublicGameEvent[],locale:Locale,side:Viewer,detailMode:ChronicleDetailMode) {
 return renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={input} side={side} cardDetailsById={{}} cardDetailRequests={{failedDetailIds:new Set(),requestCardDetail:()=>{}}} cardPresentationsById={catalog(locale)} displayMode="text-card" detailMode={detailMode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
}
function rows(html:string,status="result") {return markupElementTexts(html,"li",{name:"data-result-status",value:status},true);}
function checkLists(html:string,count=1) {expect(markupElementTexts(html,"ul",{name:"class",value:"chronicleResultList"},true)).toHaveLength(count);}
function assertOneBadge(html:string) {expect(markupAttributes(html,"span","class").filter(s=>s.startsWith("turnActionBadge "))).toHaveLength(1);}
const maintained=(drawTax=false,eligible=true)=>{
 const f=fixture({drawTax,runnerDeck:{...runnerDeck,cards:[...runnerDeck.cards,{id:689,quantity:1}]}});
 const target=moveRunnerCardCopyToGrip(f.state,689);
 const state=apply(f.state,"runner",a=>a.type==="install_card" && a.source===target);
 if(eligible)state.cardInstances[target]!.maintenance=true;
 return {state,source:f.sources[0]!,target};
};

it.each(locales)("renders native maintenance as the same real result list in %s, including interruption and undo/reentry",locale=>{
 const t=translator(locale), cards=catalog(locale);
 for(const tax of [false,true]) {
   const f=maintained(tax);
   const initial=structuredClone(f.state);
   const played=play(f.state,f.source);
   const pending=tax?applyChoice(played,"runner","pay_credit"):played;
   const repaired=applyChoice(pending,"runner",f.target);
   const declined=applyChoice(pending,"runner","decline");
   const replayed=replay(initial,repaired);
   const expected=[t("details.compactGain",{amount:1}),t("details.compactDraw",{amount:1}),t("resultList.maintenanceDone",{target:cards[689]!.title})];
   for(const side of viewers)for(const mode of modes) {
     const opened=render(events(initial,pending,side),locale,side,mode);
     expect(rows(opened,"open")).toEqual([t("resultList.maintenanceOpen")]);
     expect(rows(opened)).toEqual(expected.slice(0,2));
     const input=events(initial,repaired,side);
     const final=render(input,locale,side,mode);
     checkLists(final);expect(rows(final)).toEqual(expected);expect(rows(final,"open")).toEqual([]);
     if(!tax)expect(markupElementTexts(final,"article")).toHaveLength(1);
     assertOneBadge(final);
     expect(markupElementTexts(final,"strong").filter(text=>text===t("resultList.played",{source:cards[718]!.title}))).toHaveLength(1);
     expect(markupElementTexts(final,"button").some(text=>text.includes(cards[689]!.title))).toBe(true);
     expect(rows(render(replayed.flatMap(checkpoint=>events(initial,checkpoint,side).slice(-1)),locale,side,mode))).toEqual(expected);
     expect(rows(render([input[0]!,...input],locale,side,mode))).toEqual(expected);
     const afterUndo=events(initial,declined,side);
     afterUndo[afterUndo.length-1]!.historyRevision=2;
     expect(rows(render(afterUndo,locale,side,mode))).toEqual([...expected.slice(0,2),t("resultList.maintenanceDeclined")]);
     const tail=render(input.slice(-1),locale,side,mode);
     expect(markupAttributes(tail,"p","data-chronicle-diagnostic")).toContain("missing_start");
     expect(accessibleCreditText(tail)).toContain(cards[689]!.title);
   }
 }
 const f=maintained(false,false), initial=structuredClone(f.state), state=play(f.state,f.source);
 for(const side of viewers)for(const mode of modes) {
   const h=render(events(initial,state,side),locale,side,mode);
   expect(rows(h)).toEqual([t("details.compactGain",{amount:1}),t("details.compactDraw",{amount:1})]);
   expect(rows(h,"open")).toEqual([]);
 }
});

it.each(locales)("renders native expose, closed review, separate prevention and later measurement effects in %s",locale=>{
 const t=translator(locale),cards=catalog(locale);
 for(const kind of ["direct","pass","prevent","rez"] as const) {
   const f=preparedIceFixture();f.state.cardInstances[f.ice]!.faceup=false;f.state.cardInstances[f.ice]!.rezzed=false;
   const department=kind==="direct"?undefined:addRezzedCorpRootForTest(f.state,114,"rd","prevention");
   if(kind==="rez"){f.state.cardInstances[department!]!.rezzed=false;f.state.cardInstances[department!]!.faceup=false;}
   const initial=structuredClone(f.state);
   const first=measureIce(f.state);
   let shown=first;
   if(kind==="rez")shown=applyChoice(shown,"corp","department_"+department);
   if(kind!=="direct")shown=applyChoice(shown,"corp",kind==="prevent"?"department_"+department:"pass");
   const final=kind==="prevent"?shown:finishMeasurementReview(shown);
   const replayed=replay(initial,final);
   for(const side of viewers)for(const mode of modes) {
     if(kind!=="direct") {
       const open=render(events(initial,first,side),locale,side,mode);
       expect(rows(open,"open")).toEqual([t("resultList.exposureOpen")]);
       expect(accessibleCreditText(open)).not.toContain(cards[465]!.title);
     }
     if(kind!=="prevent") expect(rows(render(events(initial,shown,side),locale,side,mode),"open")).toEqual([t("resultList.reviewOpen")]);
     const input=events(initial,final,side), h=render(input,locale,side,mode);
     checkLists(h);assertOneBadge(h);expect(rows(h,"open")).toEqual([]);
     expect(rows(h)).toHaveLength(3);
     expect(rows(h)[0]).toBe(t("resultList.paid",{amount:1}));
     expect(rows(h)[1]).toContain("−2");
     expect(rows(h)[2]).toBe(kind==="prevent"?t("resultList.exposurePrevented"):t("resultList.exposed",{card:cards[465]!.title,location:t("details.installedPosition",{server:t("server.hq"),area:"ice",position:1})}));
     expect(markupElementTexts(h,"strong").filter(text=>text===t("resultList.activated",{source:cards[1232]!.title}))).toHaveLength(1);
     if(kind==="prevent"||kind==="rez") {
       const reaction=input.find(event=>event.publicPayload.exposePreventionDecision===(kind==="rez"?"rez":"use"))!;
       const paid=kind==="rez"?reaction.publicPayload.exposurePreventionRez!.paidCredits:reaction.publicPayload.paidCredits as number;
       expect(accessibleCreditText(h)).toContain(t(kind==="rez"?"resultList.preventionRez":"resultList.preventionPaid",{source:cards[114]!.title,amount:paid}));
     }
     if(kind==="prevent")expect(accessibleCreditText(h)).not.toContain(cards[465]!.title);
     else {
       expect(markupElementTexts(h,"button").some(text=>text.includes(cards[465]!.title))).toBe(true);
       expect(markupElementTexts(h,"article")).toHaveLength(kind==="rez"?2:1);
     }
     expect(rows(render(replayed.flatMap(checkpoint=>events(initial,checkpoint,side).slice(-1)),locale,side,mode))).toEqual(rows(h));
   }
   if(kind==="direct") {
     const consumed=encounterMeasuredIce(final);
     const h=render(events(initial,consumed,"runner"),locale,"runner","simple");
     expect(accessibleCreditText(h)).toContain(t("details.iceMeasurement_consumed",{source:cards[1232]!.title,target:cards[465]!.title,server:t("server.hq"),position:1,amount:"−2"}));
   }
 }
});

it("uses existing generic effect receipt grouping for a mixed synthetic sequence, never names, stale deliveries or duplicate claims",()=>{
 const make=(version:number,id:number,kind:"gain_credits"|"draw_cards",amount:number,step:number,start:number):PublicGameEvent=>({
   eventId:id,type:"resolve_choice",stateVersionBefore:version-1,stateVersionAfter:version,turnSerial:1,publicPayload:{
     actor:"runner",actionType:"resolve_choice",chronicleParts:[{originStateVersion:start,startId:0,step,status:step?"completed":"open",owner:"runner",sourceDefinitionId:718,receipt:{kind:"effect",effectId:0}}],
     resolvedEffects:[{effectId:0,kind,amount,side:"runner",sourceDefinitionId:718,visibility:"public"}],
   }});
 const first=make(5,5,"gain_credits",4,0,5),second=make(6,6,"draw_cards",2,1,5);
 const third=make(7,7,"gain_credits",4,0,7),fourth=make(8,8,"draw_cards",2,1,7);
 const input=[first,second,third,fourth];
 const h=render(input,"en","observer","simple");
 checkLists(h,2);expect(rows(h)).toEqual(["gained 4 credits","drew 2 cards","gained 4 credits","drew 2 cards"]);
 // One event completes A and opens B, alongside a distinct unclaimed
 // public effect. Neither the old completion nor the new opening vanishes.
 const concurrent=structuredClone(second);
 concurrent.publicPayload.chronicleParts!.push({originStateVersion:6,startId:1,step:0,status:"open",owner:"runner",sourceDefinitionId:718,receipt:{kind:"effect",effectId:1}});
 concurrent.publicPayload.resolvedEffects!.push(
  {effectId:1,kind:"gain_credits",amount:3,side:"runner",sourceDefinitionId:718,visibility:"public"},
  {effectId:2,kind:"gain_credits",amount:7,side:"corp",sourceDefinitionId:114,visibility:"public"});
 const next=make(7,7,"draw_cards",1,1,6);
 next.publicPayload.chronicleParts![0]!.startId=1;
 const combined=render([first,concurrent,next],"en","observer","simple");
 checkLists(combined,2);
 expect(rows(combined)).toEqual(["gained 3 credits","drew 1 card","gained 4 credits","drew 2 cards"]); // newest action first, each result list in engine order
 expect(accessibleCreditText(combined)).toContain("7 credits");
 const damaged=structuredClone(second);
 damaged.publicPayload.chronicleParts![0]!.sourceDefinitionId=689;
 expect(chronicleSequencePresentation([first,damaged]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
 const conflict=render([first,{...first,publicPayload:{...first.publicPayload,actor:"corp"}},second],"en","observer","simple");
 expect(markupAttributes(conflict,"p","data-chronicle-error")).toContain("conflicting_delivery");
});

it.each(locales)("preserves no unknown ICE name across full native hidden-twin prevention and replay in %s",locale=>{
 const make=(definitionId:number)=>{
  const f=preparedIceFixture();f.state.cardInstances[f.ice]!.definitionId=definitionId;
  f.state.cardInstances[f.ice]!.faceup=false;f.state.cardInstances[f.ice]!.rezzed=false;
  const source=addRezzedCorpRootForTest(f.state,114,"rd","prevention");
  const initial=structuredClone(f.state);
  const state=applyChoice(measureIce(f.state),"corp","department_"+source);
  const replayed=replay(initial,state);
  return {initial,state,replayed};
 };
 const a=make(465),b=make(12);
 for(const side of ["runner","observer"] as const)for(const mode of modes) {
  const x=render(events(a.initial,a.state,side),locale,side,mode);
  const y=render(events(b.initial,b.state,side),locale,side,mode);
  expect(accessibleCreditText(x)).toEqual(accessibleCreditText(y));
  expect(rows(render(a.replayed.flatMap(checkpoint=>events(a.initial,checkpoint,side).slice(-1)),locale,side,mode))).toEqual(rows(x));
  expect(accessibleCreditText(x)).not.toContain(catalog(locale)[465]!.title);
  expect(accessibleCreditText(x)).not.toContain(catalog(locale)[12]!.title);
 }
});

it("keeps a genuinely unclaimed outcome and description-only receipt of a list-owned play without a second source or badge (synthetic additions)",()=>{
 const f=maintained(),initial=structuredClone(f.state),pending=play(f.state,f.source);
 const input=events(initial,applyChoice(pending,"runner",f.target),"runner");
 const opening=input[0]!;
 opening.publicPayload.resolvedEffects!.push({effectId:5,kind:"gain_credits",amount:2,sourceDefinitionId:718,side:"runner",reason:"card_resolver",visibility:"public"});
 opening.publicPayload.hostedCreditsAfter=7;
 const t=translator("en"),source=catalog("en")[718]!.title;
 for(const mode of modes) {
   const h=render(input,"en","runner",mode);
   checkLists(h);assertOneBadge(h);
   expect(rows(h)).toEqual([t("details.compactGain",{amount:1}),t("details.compactDraw",{amount:1}),t("resultList.maintenanceDone",{target:catalog("en")[689]!.title})]);
   const strong=markupElementTexts(h,"strong");
   expect(strong.filter(text=>text.includes(source))).toHaveLength(1);
   expect(accessibleCreditText(h)).toContain(t("details.compactGain",{amount:2}));
   expect(accessibleCreditText(h)).toContain(t("details.hostedRemaining",{amount:7}));
 }
 const onlyLine=structuredClone(input);
 onlyLine[0]!.publicPayload.resolvedEffects=onlyLine[0]!.publicPayload.resolvedEffects!.filter(effect=>effect.effectId!==5);
 expect(accessibleCreditText(render(onlyLine,"en","runner","simple"))).toContain(t("details.hostedRemaining",{amount:7}));
});

it("limits each structured title/result to exact typed card references even if display titles collide (synthetic)",()=>{
 const html=renderToStaticMarkup(<IntlProvider locale="en" messages={en} timeZone="UTC"><ChronicleEntry
 item={{id:"synthetic",title:"Same played:",category:"card",importance:"normal",visibility:"public",groupLabel:"card",cardDefinitionId:718,cardTitle:"Same",cardDetailLines:[],chips:[],
 resultLines:[{key:"target",text:"Same repaired for free",cardDefinitionIds:[689]},{key:"payment",text:"1 credit paid",cardDefinitionIds:[]}]}}
 card={null} cardReferences={[{cardDefinitionId:689,title:"Same",card:null,cardDetailLines:[]},{cardDefinitionId:12,title:"credit",card:null,cardDetailLines:[]}]}
 displayMode="text-card" detailMode="simple" groupKind="runner" onFocusCard={()=>{}} /></IntlProvider>);
 expect(markupElementTexts(html,"button")).toEqual(["Same","Same"]);
 expect(rows(html)).toEqual(["Same repaired for free","1 credit paid"]);
});

it.each(locales)("diagnoses malformed prevention reaction receipts and preserves zero payment in %s (native receipt with synthetic corruption)",locale=>{
  const f=preparedIceFixture();
  f.state.cardInstances[f.ice]!.faceup=false;
  f.state.cardInstances[f.ice]!.rezzed=false;
  const department=addRezzedCorpRootForTest(f.state,114,"rd","prevention");
  const initial=structuredClone(f.state);
  const prevented=applyChoice(measureIce(f.state),"corp","department_"+department);
  const t=translator(locale), cards=catalog(locale);
  const translateReaction: ChronicleTranslate=(key,values)=>t(key as Parameters<typeof t>[0],values);
  for (const side of viewers) {
    const input=events(initial,prevented,side);
    const reaction=input.find(event=>event.publicPayload.exposePreventionDecision==="use")!;
    expect(reaction).toBeDefined();
    for (const [field, values] of [
      ["sourceDefinitionId", [undefined, 0, "invalid"]],
      ["paidCredits", [undefined, -1, 0.5, "invalid"]],
    ] as const) {
      for (const value of values) {
        const corrupted=structuredClone(input);
        const invalid=corrupted.find(event=>event.eventId===reaction.eventId)!;
        const payload=invalid.publicPayload as Record<string,unknown>;
        if (value===undefined) delete payload[field]; else payload[field]=value;
        expect(chronicleSequencePresentation(corrupted).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
        expect(markupAttributes(render(corrupted,locale,side,"simple"),"p","data-chronicle-diagnostic")).toContain("invalid_receipt");
        expect(()=>formatExposureReaction(invalid,cards,translateReaction)).toThrow("chronicle_exposure_reaction_payment_unbound");
      }
    }
    const zero=structuredClone(input);
    const zeroReaction=zero.find(event=>event.eventId===reaction.eventId)!;
    zeroReaction.publicPayload.paidCredits=0;
    expect(chronicleSequencePresentation(zero).diagnostics).toEqual([]);
    const text=t("resultList.preventionPaid",{source:cards[114]!.title,amount:0});
    expect(formatExposureReaction(zeroReaction,cards,translateReaction)?.title).toBe(text);
    for (const mode of modes) expect(accessibleCreditText(render(zero,locale,side,mode))).toContain(text);
  }
});
