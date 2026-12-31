import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { type GameState,type PublicGameEvent } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect,it } from "vitest";
import { hqBreachExposureFixture,enterHqBreachExposure,closeHqBreachExposure } from "../../../packages/engine/src/test-fixtures/hq-breach-exposure";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import { accessibleCreditText, markupElementTexts } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages={de,en,fr},sides=["runner","corp","observer"] as const,modes=["simple","medium","full"] as const;
const text={
 de:{source:(s:string)=>s+":",count:"Aufgedeckte Karten: 4",review:"Ansicht der aufgedeckten Karten offen",positions:["HQ · Root 1","Remote 1 · Root 1","Remote 1 · ICE 1","Remote 1 · ICE 2"],target:(card:string,loc:string)=>card+" bei "+loc+" vorübergehend offengelegt"},
 en:{source:(s:string)=>s+":",count:"Exposed cards: 4",review:"Review of exposed cards pending",positions:["HQ · Root 1","Remote 1 · Root 1","Remote 1 · ICE 1","Remote 1 · ICE 2"],target:(card:string,loc:string)=>card+" temporarily exposed at "+loc},
 fr:{source:(s:string)=>s+" :",count:"Cartes exposées : 4",review:"Consultation des cartes exposées en cours",positions:["QG · racine 1","Serveur distant 1 · racine 1","Serveur distant 1 · glace 1","Serveur distant 1 · glace 2"],target:(card:string,loc:string)=>card+" temporairement exposé à "+loc},
};
const runText={
 de:{you:"Du",other:"Der Runner",server:"HQ",full:(subject:string)=>subject+": Run auf HQ gestartet.",group:(subject:string)=>subject+": Run gestartet.",mark:"1. Aktion in diesem Zug",count2:"Aufgedeckte Karten: 2"},
 en:{you:"You",other:"The Runner",server:"HQ",full:(subject:string)=>subject+": started a run on HQ.",group:(subject:string)=>subject+": Started the run.",mark:"Action 1 this turn",count2:"Exposed cards: 2"},
 fr:{you:"Vous",other:"Le Runner",server:"QG",full:(subject:string)=>subject+" : piratage de QG lancé.",group:(subject:string)=>subject+" : début du piratage.",mark:"Action 1 ce tour-ci",count2:"Cartes exposées : 2"},
};
function articleForHeading(html:string,title:string){
  const articles=[...html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gu)].map(match=>match[0]);
  const found=articles.filter(article=>markupElementTexts(article,"strong",undefined,true).includes(title));
  expect(found,`Expected heading ${title}; actual: ${JSON.stringify(markupElementTexts(html,"strong",undefined,true))}`).toHaveLength(1);
  return found[0]!;
}
function exactVisibleRows(html:string,expected:string[]){
  expect(markupElementTexts(html,"li",undefined,true)).toEqual(expected);
}
/** Control changes only serialized visible order, not native or expected data. */
function swapFirstVisibleRows(html:string){
  const [a,b]=[...html.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/gu)];
  if(!a||!b) throw Error("counterprobe_visible_rows_missing");
  return html.slice(0,a.index)+b[0]+html.slice(a.index+a[0].length,b.index)+a[0]+html.slice(b.index+b[0].length);
}
function project(state:GameState,initial:GameState,side:typeof sides[number]){
  return (side==="observer"?state.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(state,side).publicEvents)
    .filter(e=>e.stateVersionAfter>initial.stateVersion);
}
it.each(["de","en","fr"] as const)("native HQ exposure review and close uses one ordered list (%s)",locale=>{
  const cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));
  const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const f=hqBreachExposureFixture("hq-web-receipt"),started=enterHqBreachExposure(f.state),ended=closeHqBreachExposure(started);
  const title=text[locale].source(cards[36]!.title);
  const render=(events:PublicGameEvent[],side:typeof sides[number],detailMode:typeof modes[number])=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side}
      cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode}
      cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  for(const observed of [started,ended]){
    const replay=replayEvents(f.state,observed.eventLog.slice(f.state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(observed));
    for(const side of sides){
      const events=project(observed,f.state,side),plan=chronicleSequencePresentation(events,cards);
      expect(plan.diagnostics).toEqual([]);
      const lists=[...plan.resultLists.listsByAnchor.values()].flat().filter(l=>l.steps[0]?.step.part.receipt.kind==="exposure");
      expect(lists).toHaveLength(1);
      const list=lists[0]!,expected=[{key:"exposure:count",text:text[locale].count,cardDefinitionIds:[]},
        ...[606,594,589,589].map((id,i)=>({key:`exposure:target:${i}`,text:text[locale].target(cards[id]!.title,text[locale].positions[i]!),cardDefinitionIds:[id]})),
        ...(observed===started?[{key:"exposure:review",text:text[locale].review,cardDefinitionIds:[],pending:true}]:[])];
      const item=formatChronicleResultList(list,cards,t);
      expect(item.title).toBe(title);expect(item.resultLines).toEqual(expected);expect(item.actionUse).toBeUndefined();
      const direct=formatChronicleEvent(list.anchor,side,{cardPresentationsById:cards,translate:t});
      expect(direct.title).toBe(title);
      expect(direct.resultLines?.slice(0,6)).toEqual([...expected.slice(0,5),{key:"exposure:review",text:text[locale].review,cardDefinitionIds:[],pending:true}]);
      for(const mode of modes){
        const html=render(events,side,mode);
        const expectedTexts=expected.map(row=>row.text);
        exactVisibleRows(articleForHeading(html,title),expectedTexts);
        // This fixture has no unrelated result list; unknown additional rows
        // anywhere in the panel must not be hidden by selecting expected text.
        exactVisibleRows(html,expectedTexts);
        const runArticle=articleForHeading(html,runText[locale].group(side==="runner"?runText[locale].you:runText[locale].other));
        expect(markupElementTexts(runArticle,"span",{name:"aria-label",value:runText[locale].mark})).toHaveLength(1);
        expect(markupElementTexts(html,"span",{name:"aria-label",value:runText[locale].mark})).toHaveLength(1);
        if(locale==="en" && side==="observer" && mode==="simple" && observed===started){
          expect(()=>exactVisibleRows(swapFirstVisibleRows(html),expectedTexts)).toThrow();
          const extra=html.replace("</ul>","<li>Unexpected result row</li></ul>");
          expect(()=>exactVisibleRows(extra,expectedTexts)).toThrow();
        }
        const replayHtml=render(project(replay.state,f.state,side),side,mode);
        exactVisibleRows(articleForHeading(replayHtml,title),expectedTexts);
        expect(replayHtml).toBe(html);
      }
    }
  }
});

import { syntheticHqBreachMergeObservation } from "../../../packages/engine/src/test-fixtures/hq-breach-exposure";
it("controlled merged observation does not attribute prior-only position as another HQ exposure and diagnoses contradictory close",()=>{
  const locale="en",cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.title}]));
  const t=createTranslator({locale,messages:en,namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const {event,state,before}=syntheticHqBreachMergeObservation();
  expect(state.pendingChoice).toEqual(before.pendingChoice);
  const plan=chronicleSequencePresentation([event],cards),list=[...plan.resultLists.listsByAnchor.values()].flat()[0]!;
  expect(plan.diagnostics).toEqual([]);
  const item=formatChronicleResultList(list,cards,t);
  expect(item.resultLines?.[0]?.text).toBe("Exposed cards: 3");
  expect(item.resultLines?.filter(r=>r.text.includes("temporarily exposed"))).toHaveLength(3);
  expect(item.resultLines?.some(r=>r.cardDefinitionIds.includes(606)&&!r.text.includes("temporarily exposed"))).toBe(true);
  const f=hqBreachExposureFixture("hq-cut"),start=enterHqBreachExposure(f.state),end=closeHqBreachExposure(start);
  const events=project(end,f.state,"observer"),close=events.find(e=>e.publicPayload.exposureChroniclePhase==="breachClosed")!;
  for(const field of ["publicRevealTitles","exposedServerLabels","exposedCardInstanceIds"]){
    const altered={...close,publicPayload:{...close.publicPayload,[field]:"synthetic contradictory value"}};
    const invalid=chronicleSequencePresentation([altered],cards);
    expect(invalid.diagnostics.length).toBeGreaterThan(0);
  }
  const cut=chronicleSequencePresentation([close],cards);
  expect([...cut.resultLists.listsByAnchor.values()].flat()).toHaveLength(0);
});

it.each(["de","en","fr"] as const)("actual paid start_run without HQ Root retains exact independent heading and mark (%s)",locale=>{
 const cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));
 const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
 const f=hqBreachExposureFixture("hq-paid-start",true,true,false,false);
 // Avoid unrelated, legal root-rez interrupts in this explicit initial setup.
 f.state.reinforcedWindowHold={runner:false,corp:false};
 const root=f.targetIds[0]!;
 f.state.cardInstances[root]!.rezzed=true;f.state.cardInstances[root]!.faceup=true;
 const started=enterHqBreachExposure(f.state), ended=closeHqBreachExposure(started);
 const sourceTitle=text[locale].source(cards[36]!.title);
 const render=(events:PublicGameEvent[],side:typeof sides[number],mode:typeof modes[number])=>renderToStaticMarkup(
   <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
 const openingRows=[{key:"exposure:count",text:runText[locale].count2,cardDefinitionIds:[]},
   ...[0,1].map(i=>({key:`exposure:target:${i}`,text:text[locale].target(cards[589]!.title,text[locale].positions[i+2]!),cardDefinitionIds:[589]})),
   {key:"exposure:review",text:text[locale].review,cardDefinitionIds:[],pending:true}];
 for(const state of [started,ended]){
   const replay=replayEvents(f.state,state.eventLog.slice(f.state.eventLog.length));
   expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(state));
   const expected=state===started?openingRows:openingRows.slice(0,-1);
   const expectedTexts=expected.map(row=>row.text);
   for(const side of sides){
     const events=project(state,f.state,side),event=events.find(e=>e.publicPayload.exposureChroniclePhase==="breachReview")!;
     expect(event.type).toBe("start_run");
     const sequence=chronicleSequencePresentation(events,cards);
     expect(sequence.diagnostics).toEqual([]);
     const list=[...sequence.resultLists.listsByAnchor.values()].flat().find(l=>l.steps[0]?.step.part.receipt.kind==="exposure")!;
     expect(list.ownsAction).toBe(false);
     const item=formatChronicleResultList(list,cards,t);
     expect(item.title).toBe(sourceTitle);expect(item.resultLines).toEqual(expected);expect(item.actionUse).toBeUndefined();
     const fullRun=runText[locale].full(side==="runner"?runText[locale].you:runText[locale].other);
     const direct=formatChronicleEvent(event,side,{cardPresentationsById:cards,translate:t});
     expect(direct.title).toBe(sourceTitle);
     expect(direct.actionUse).toMatchObject({clicks:1,start:1,end:1});
     expect(direct.resultLines?.map(row=>row.text)).toEqual([...openingRows.map(row=>row.text),fullRun]);
     const damage=structuredClone(event);
     delete damage.publicPayload.exposureChroniclePhase;delete damage.publicPayload.chronicleParts;
     delete damage.publicPayload.exposureBreachRunId;delete damage.publicPayload.breachId;
     const invalid=formatChronicleEvent(damage,side,{cardPresentationsById:cards,translate:t});
     expect(invalid.diagnostic).toBeDefined();
     expect(invalid.actionUse).toMatchObject({clicks:1,start:1,end:1});
     expect(invalid.description).toBe(fullRun);
     for(const mode of modes){
       const html=render(events,side,mode);
       const exposureArticle=articleForHeading(html,sourceTitle);
       exactVisibleRows(exposureArticle,expectedTexts);
       exactVisibleRows(html,expectedTexts);
       expect(markupElementTexts(exposureArticle,"span",{name:"aria-label",value:runText[locale].mark})).toEqual([]);
       const runArticle=articleForHeading(html,runText[locale].group(side==="runner"?runText[locale].you:runText[locale].other));
       expect(markupElementTexts(runArticle,"span",{name:"aria-label",value:runText[locale].mark})).toHaveLength(1);
       expect(markupElementTexts(html,"span",{name:"aria-label",value:runText[locale].mark})).toHaveLength(1);
       const replayHtml=render(project(replay.state,f.state,side),side,mode);
       exactVisibleRows(articleForHeading(replayHtml,sourceTitle),expectedTexts);
       expect(replayHtml).toBe(html);
       const damagedHtml=render([damage],side,mode);
       expect(damagedHtml).toContain("data-chronicle-diagnostic=");
       const damagedRun=articleForHeading(damagedHtml,runText[locale].group(side==="runner"?runText[locale].you:runText[locale].other));
       expect(markupElementTexts(damagedRun,"span",{name:"aria-label",value:runText[locale].mark})).toHaveLength(1);
       expect(markupElementTexts(damagedHtml,"span",{name:"aria-label",value:runText[locale].mark})).toHaveLength(1);
       exactVisibleRows(damagedHtml,[]);
     }
   }
 }
});


it("HQ receipt rejects malformed primary binding/delivery, retains independent public effects (controlled synthetic mutations)",()=>{
 const locale="en",cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.title}]));
 const t=createTranslator({locale,messages:en,namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
 const f=hqBreachExposureFixture("hq-boundary"),start=enterHqBreachExposure(f.state),end=closeHqBreachExposure(start);
 const events=project(end,f.state,"observer"),opened=events.find(e=>e.publicPayload.exposureChroniclePhase==="breachReview")!,
   close=events.find(e=>e.publicPayload.exposureChroniclePhase==="breachClosed")!;
 const slot=opened.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="exposure")!;
 const malformed:PublicGameEvent[]=[
   {...opened,publicPayload:{...opened.publicPayload,revealedCount:0}},
   {...opened,publicPayload:{...opened.publicPayload,sourceDefinitionId:341}},
   {...opened,publicPayload:{...opened.publicPayload,breachId:"777.breach"}},
   {...opened,publicPayload:{...opened.publicPayload,accessServerId:"rd"}},
   {...opened,publicPayload:{...opened.publicPayload,exposureBreachRunId:777}},
   {...opened,publicPayload:{...opened.publicPayload,exposedPositionKeys:"root:0,root:0,ice:0,ice:0"}},
   {...opened,publicPayload:{...opened.publicPayload,chronicleParts:[slot,slot]}},
   {...opened,publicPayload:{...opened.publicPayload,chronicleParts:[]}},
 ];
 const completelyMissing=structuredClone(opened);
 delete completelyMissing.publicPayload.chronicleParts;delete completelyMissing.publicPayload.exposureChroniclePhase;
 delete completelyMissing.publicPayload.exposureChronicleSourceDefinitionId;delete completelyMissing.publicPayload.exposureBreachRunId;
 delete completelyMissing.publicPayload.exposureBreachTargetPositions;
 malformed.push(completelyMissing);
 const render=(ev:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={en} timeZone="UTC"><ChroniclePanel events={ev} side="observer" cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode="simple" cardLanguage="en" onFocusCard={()=>{}} /></IntlProvider>);
 for(const event of malformed) {
   expect(chronicleSequencePresentation([event],cards).diagnostics.length).toBeGreaterThan(0);
   expect(formatChronicleEvent(event,"observer",{cardPresentationsById:cards,translate:t}).diagnostic).toBeDefined();
   expect(render([event])).toContain("data-chronicle-diagnostic=");
 }
 const normalRows=markupElementTexts(render([opened,close]),"li",undefined,true);
 expect(markupElementTexts(render([opened,opened,close]),"li",undefined,true)).toEqual(normalRows);
 expect(render([opened,malformed[0]!,close])).toContain('data-chronicle-error="conflicting_delivery"');
 const revision={...close,historyRevision:(close.historyRevision??0)+1};
 expect(markupElementTexts(render([opened,revision]),"li",undefined,true)).toEqual(normalRows);
 expect(render([opened,close,revision])).toContain('data-chronicle-error="ambiguous_history"');
 const independent:PublicGameEvent={...completelyMissing,publicPayload:{...completelyMissing.publicPayload,resolvedEffects:[
   {effectId:0,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
   {effectId:1,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
   {effectId:2,kind:"lose_credits",side:"corp",visibility:"public",sourceDefinitionId:491,amount:2,paidCredits:2,reason:"damage_prevention_surcharge_paid"},
 ]}};
 const rendered=accessibleCreditText(render([independent]));
 expect(rendered.split(t("details.hostedAdded",{amount:3,source:cards[223]!.title})).length-1).toBe(2);
 expect(rendered.split(t("details.paidPreventionSurcharge",{source:cards[491]!.title,amount:2,total:2})).length-1).toBe(1);
 const redirected=hqBreachExposureFixture("hq-redirected-probe",true,true,true);
 const redirectedEnd=closeHqBreachExposure(enterHqBreachExposure(redirected.state,"rd"));
 const redirectedEvents=project(redirectedEnd,redirected.state,"observer");
 const redirectedOpen=redirectedEvents.find(e=>e.publicPayload.exposureChroniclePhase==="breachReview")!;
 const redirectedClose=redirectedEvents.find(e=>e.publicPayload.exposureChroniclePhase==="breachClosed")!;
 const changedPair:PublicGameEvent={...redirectedClose,publicPayload:{...redirectedClose.publicPayload,serverId:"hq"}};
 expect(chronicleSequencePresentation([redirectedOpen,changedPair],cards).diagnostics.length).toBeGreaterThan(0);

});

it("real observer public disclosure unaffected by differing hidden HQ candidate",()=>{
 const f=hqBreachExposureFixture("hq-observer-twin"),a=f.state,b=structuredClone(a);
 const h=b.corp.hq[0]!,r=b.corp.rd.find(id=>b.cardInstances[id]!.definitionId!==b.cardInstances[h]!.definitionId)!;
 const ri=b.corp.rd.indexOf(r);b.corp.hq[0]=r;b.corp.rd[ri]=h;
 b.cardInstances[h]!.zone={side:"corp",zone:"rd"};b.cardInstances[r]!.zone={side:"corp",zone:"hq"};
 const aa=closeHqBreachExposure(enterHqBreachExposure(a)),bb=closeHqBreachExposure(enterHqBreachExposure(b));
 for(const side of sides){
   const events=project(aa,a,side);
   expect(events).toEqual(project(bb,b,side));
   for(const event of events) for(const id of [h,r,...f.targetIds]) expect(JSON.stringify(event.publicPayload)).not.toContain(id);
 }
});
