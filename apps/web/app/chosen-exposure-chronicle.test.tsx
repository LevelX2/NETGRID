import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { publicEventIdentity, type GameState, type PublicGameEvent } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { chosenExposureFixture, playChosenExposure, resolveChosenExposure, chosenFortExposureFixture, chooseExposureFort } from "../../../packages/engine/src/test-fixtures/chosen-exposure";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList, hasChosenExposureClaim } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import { accessibleCreditText, markupAttributes, markupElementTexts } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages={de,en,fr};
const language = {
  de: { play:(source:string)=>source+" gespielt:", source:(source:string)=>source+":", paid:"1 Credit bezahlt",
    open:"Auswahl der aufzudeckenden Karten offen", count:(n:number)=>"Aufgedeckte Karten: "+n,
    target:(card:string,loc:string)=>card+" bei "+loc+" vorübergehend offengelegt",
    locations:["HQ · ICE 1","Remote 1 · Root 1","Remote 1 · ICE 1"] },
  en: { play:(source:string)=>source+" played:", source:(source:string)=>source+":", paid:"1 credit paid",
    open:"Selection of cards to expose pending", count:(n:number)=>"Exposed cards: "+n,
    target:(card:string,loc:string)=>card+" temporarily exposed at "+loc,
    locations:["HQ · ICE 1","Remote 1 · Root 1","Remote 1 · ICE 1"] },
  fr: { play:(source:string)=>source+" joué :", source:(source:string)=>source+" :", paid:"1 crédit payé",
    open:"Sélection des cartes à exposer en attente", count:(n:number)=>"Cartes exposées : "+n,
    target:(card:string,loc:string)=>card+" temporairement exposé à "+loc,
    locations:["QG · glace 1","Serveur distant 1 · racine 1","Serveur distant 1 · glace 1"] },
};
const modes=["simple","medium","full"] as const;
const sides=["runner","corp","observer"] as const;
function project(state:GameState, initial:GameState, side:typeof sides[number]) {
  return (side==="observer"?state.eventLog.map(event=>spectatorEvent(projectEngineEventToPublicEvent(event))):
    getPlayerView(state,side).publicEvents).filter(event=>event.stateVersionAfter>initial.stateVersion);
}
function catalog(locale:keyof typeof messages) {
  return Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));
}
const ids=[491,117,491];

it.each(["de","en","fr"] as const)("chosen exposure native 0/1/3 and distinct plays: exact list and replay panel (%s)",locale=>{
  const cards=catalog(locale), text=language[locale], t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const card=(id:number)=>cards[id]!.title;
  const render=(events:PublicGameEvent[],side:typeof sides[number],detailMode:typeof modes[number])=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side}
      cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode}
      cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  for(const count of [0,1,3]){
    const f=chosenExposureFixture("chosen-panel-"+count);
    const started=playChosenExposure(f.state,f.sourceIds[0]!);
    expect(started.runner.credits).toBe(f.state.runner.credits-1);
    expect(started.pendingChoice).toBeDefined();
    const ended=resolveChosenExposure(started,f.targetIds.slice(0,count));
    const second=count===3?playChosenExposure(ended,f.sourceIds[1]!):undefined;
    const secondEnd=second?resolveChosenExposure(second,[]):undefined;
    for(const observed of [started,ended,...(second&&secondEnd?[second,secondEnd]:[])]){
      const replay=replayEvents(f.state,observed.eventLog.slice(f.state.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(observed));
      for(const side of sides){
        const events=project(observed,f.state,side);
        const plan=chronicleSequencePresentation(events,cards);
        expect(plan.diagnostics).toEqual([]);
        const groups=[...plan.resultLists.listsByAnchor.values()].flat()
          .filter(list=>list.steps[0]?.step.part.receipt.kind==="exposure");
        expect(groups).toHaveLength(observed===second||observed===secondEnd?2:1);
        const allRows:string[][]=[], headings:string[]=[];
        for(const [index,list] of groups.entries()){
          const closed=index===0?observed!==started:observed===secondEnd;
          const n=index===0?count:0;
          const ident=publicEventIdentity(list.anchor);
          const expected=[
            {key:`${ident.historyRevision}:${ident.eventId}:play-cost`,text:text.paid,cardDefinitionIds:[]},
            ...(closed?[{key:"exposure:count",text:text.count(n),cardDefinitionIds:[]},
              ...ids.slice(0,n).map((definitionId,i)=>({key:`exposure:target:${i}`,text:text.target(card(definitionId),text.locations[i]!),cardDefinitionIds:[definitionId]}))]:
              [{key:"exposure:selection",text:text.open,cardDefinitionIds:[],pending:true}])
          ];
          const item=formatChronicleResultList(list,cards,t);
          expect(item.title).toBe(text.play(card(303)));
          expect(item.resultLines).toEqual(expected);
          expect(item.actionUse).toMatchObject({clicks:1,start:index+1,end:index+1});
          allRows.push(expected.map(row=>row.text)); headings.push(item.title);
          const start=formatChronicleEvent(list.anchor,side,{cardPresentationsById:cards,translate:t});
          expect(start.title).toBe(text.play(card(303)));
          expect(start.resultLines).toEqual([expected[0],{key:"exposure:selection",text:text.open,cardDefinitionIds:[],pending:true}]);
          if(closed){
            const last=list.steps.at(-1)!.event;
            const direct=formatChronicleEvent(last,side,{cardPresentationsById:cards,translate:t});
            expect(direct.title).toBe(text.source(card(303)));
            expect(direct.resultLines).toEqual(expected.slice(1));
            expect(direct.actionUse).toBeUndefined();
          }
        }
        // Public projections must not disclose instance identifiers or an unchosen definition.
        for(const event of events){
          expect(JSON.stringify(event.publicPayload)).not.toContain(f.unselectedId);
          for(const id of f.targetIds) expect(JSON.stringify(event.publicPayload)).not.toContain(id);
        }
        for(const detailMode of modes){
          const html=render(events,side,detailMode);
          expect(markupElementTexts(html,"li",undefined,true)).toEqual(allRows.reverse().flat());
          allRows.reverse();
          expect(markupElementTexts(html,"strong",undefined,true)).toEqual(headings);
          expect(render(project(replay.state,f.state,side),side,detailMode)).toBe(html);
          for (let ordinal=1;ordinal<=groups.length;ordinal++)
            expect(markupElementTexts(html,"span",{name:"aria-label",value:t("actionUse.single",{start:ordinal})})).toHaveLength(1);
          expect(accessibleCreditText(html)).not.toContain(card(578));
        }
      }
    }
  }
});

it.each(["de", "en", "fr"] as const)("chosen exposure native two same-definition ICE: exact locations, cut, gap and replay (%s)", locale => {
  const cards = catalog(locale), text = language[locale];
  const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle",
    onError: error => { throw error; } }) as unknown as ChronicleTranslate;
  const f = chosenExposureFixture("chosen-panel-two-distinct-locations");
  const started = playChosenExposure(f.state, f.sourceIds[0]!);
  const selected = [f.targetIds[0]!, f.targetIds[2]!];
  expect(new Set(selected).size).toBe(2);
  for (const id of selected) expect(started.pendingChoice?.options.some(option => option.value === id)).toBe(true);
  expect(started.runner.credits).toBe(f.state.runner.credits - 1);
  const ended = resolveChosenExposure(started, selected);
  expect(ended.pendingChoice).toBeUndefined();
  const replay = replayEvents(f.state, ended.eventLog.slice(f.state.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(ended));
  const resultRows = [
    { key: "exposure:count", text: text.count(2), cardDefinitionIds: [] },
    { key: "exposure:target:0", text: text.target(cards[491]!.title, text.locations[0]!), cardDefinitionIds: [491] },
    { key: "exposure:target:1", text: text.target(cards[491]!.title, text.locations[2]!), cardDefinitionIds: [491] },
  ];
  for (const side of sides) {
    const events = project(ended, f.state, side);
    expect(events).toHaveLength(2);
    const [start, finish] = events as [PublicGameEvent, PublicGameEvent];
    const identity = publicEventIdentity(start);
    const paid = { key: `${identity.historyRevision}:${identity.eventId}:play-cost`, text: text.paid, cardDefinitionIds: [] };
    const pending = { key: "exposure:selection", text: text.open, cardDefinitionIds: [], pending: true };
    const present = (event: PublicGameEvent) => formatChronicleEvent(event, side, { cardPresentationsById: cards, translate: t });
    const directStart = present(start), directFinish = present(finish);
    expect(directStart.resultLines).toEqual([paid, pending]);
    expect(directStart.actionUse).toMatchObject({ clicks: 1, start: 1, end: 1 });
    expect(directFinish.resultLines).toEqual(resultRows);
    expect(directFinish.actionUse).toBeUndefined();
    expect(directFinish.diagnostic).toBeUndefined();
    for (const id of f.targetIds) expect(JSON.stringify(finish.publicPayload)).not.toContain(id);
    expect(JSON.stringify(finish.publicPayload)).not.toContain(f.unselectedId);
    const lists = (input: PublicGameEvent[]) => {
      const plan = chronicleSequencePresentation(input, cards, locale);
      return { plan, groups: [...plan.resultLists.listsByAnchor.values()].flat() };
    };
    const full = lists(events);
    expect(full.plan.diagnostics).toEqual([]);
    expect(full.groups).toHaveLength(1);
    expect(full.groups[0]!.steps.map(entry => entry.event.eventId)).toEqual([start.eventId, finish.eventId]);
    const combined = formatChronicleResultList(full.groups[0]!, cards, t);
    expect(combined.resultLines).toEqual([paid, ...resultRows]);
    expect(combined.actionUse).toMatchObject({ clicks: 1, start: 1, end: 1 });
    const cut = lists([finish]);
    expect(cut.plan.diagnostics).toEqual([{ ...publicEventIdentity(finish), code: "missing_start" }]);
    expect(cut.groups).toHaveLength(1);
    const cutItem = formatChronicleResultList(cut.groups[0]!, cards, t);
    expect(cutItem.resultLines).toEqual(resultRows);
    expect(cutItem.actionUse).toBeUndefined();
    // Synthetic delivery gap only; the engine's resolution remains native.
    const gap = { ...finish, eventId: finish.eventId + 2 };
    const fragment = lists([start, gap]);
    expect(fragment.plan.diagnostics).toEqual([{ ...publicEventIdentity(start), code: "step_gap" }]);
    expect(fragment.groups).toHaveLength(2);
    expect(fragment.groups.map(group => formatChronicleResultList(group, cards, t).resultLines)).toEqual([[paid, pending], resultRows]);
    for (const detailMode of modes) {
      const render = (input: PublicGameEvent[]) => renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={input} side={side}
          cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode}
          cardLanguage={locale} onFocusCard={() => {}} /></IntlProvider>);
      const all = render(events), only = render([finish]), fragmented = render([start, gap]);
      expect(markupElementTexts(all, "li", undefined, true)).toEqual([paid, ...resultRows].map(row => row.text));
      expect(markupElementTexts(only, "li", undefined, true)).toEqual(resultRows.map(row => row.text));
      expect(markupElementTexts(fragmented, "li", undefined, true)).toEqual([...resultRows, paid, pending].map(row => row.text));
      const badge = { name: "aria-label", value: t("actionUse.single", { start: 1 }) };
      expect(markupElementTexts(all, "span", badge)).toHaveLength(1);
      expect(markupElementTexts(only, "span", badge)).toHaveLength(0);
      expect(markupElementTexts(fragmented, "span", badge)).toHaveLength(1);
      expect(only).toContain('data-chronicle-diagnostic="missing_start"');
      expect(fragmented).toContain('data-chronicle-diagnostic="step_gap"');
      expect(render(project(replay.state, f.state, side))).toBe(all);
    }
  }
});

// All alterations below are explicitly synthetic presentation probes, derived
// from native actions. They do not model a legal new engine transition.
it("chosen exposure: preserves local facts on cuts; rejects corrupt and duplicate claims",()=>{
  const locale="en",cards=catalog(locale);
  const t=createTranslator({locale,messages:en,namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const f=chosenExposureFixture("chosen-counterprobes"), started=playChosenExposure(f.state,f.sourceIds[0]!),
    ended=resolveChosenExposure(started,f.targetIds);
  const events=project(ended,f.state,"observer");
  const [start,finish]=events;
  expect(start).toBeDefined(); expect(finish).toBeDefined();
  const result=(event:PublicGameEvent)=>formatChronicleEvent(event,"observer",{cardPresentationsById:cards,translate:t});
  const direct=result(finish!);
  expect(direct.resultLines?.map(row=>row.text)).toEqual([language.en.count(3),...ids.map((id,i)=>language.en.target(cards[id]!.title,language.en.locations[i]!))]);
  const slot=finish!.publicPayload.chronicleParts!.find(part=>part.receipt.kind==="exposure")!;
  const mutations:PublicGameEvent[]=[
    {...finish!,publicPayload:{...finish!.publicPayload,revealedCount:2}},
    {...finish!,publicPayload:{...finish!.publicPayload,publicRevealDefinitionIds:"117,491,491"}},
    {...finish!,publicPayload:{...finish!.publicPayload,exposedPositionKeys:"root:0,ice:0,ice:0"}},
    {...finish!,publicPayload:{...finish!.publicPayload,chronicleParts:[slot,slot]}},
    {...finish!,publicPayload:{...finish!.publicPayload,chronicleParts:[]}},
    {...finish!,publicPayload:{...finish!.publicPayload,chronicleParts:[{...slot,owner:"corp"}]}},
    {...finish!,publicPayload:{...finish!.publicPayload,chronicleParts:[{...slot,step:2}]}},
    {...finish!,publicPayload:{...finish!.publicPayload,exposureChroniclePhase:"selection"}},
  ];
  for(const altered of mutations){
    const value=result(altered);
    expect(value.diagnostic).toBe("chosen-exposure-invalid");
    expect(value.resultLines?.some(row=>row.key.startsWith("exposure:target"))??false).toBe(false);
  }
  const plan=chronicleSequencePresentation([start!,finish!],cards);
  expect(plan.diagnostics).toEqual([]);
  const gap = {...finish!,eventId:finish!.eventId+2};
  const fragments=chronicleSequencePresentation([start!,gap],cards);
  expect(fragments.diagnostics.some(d=>d.code==="step_gap")).toBe(true);
  expect([...fragments.resultLists.listsByAnchor.values()].flat()).toHaveLength(2);
  const render=(input:PublicGameEvent[])=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={en} timeZone="UTC"><ChroniclePanel events={input} side="observer"
      cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode="simple"
      cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  for (const altered of mutations) {
    const html=render([start!,altered]);
    const rows=markupElementTexts(html,"li",undefined,true);
    expect(rows).toEqual([language.en.paid,language.en.open]);
    expect(html).toMatch(/data-chronicle-diagnostic="(?:invalid_receipt|invalid_part|duplicate_receipt)"/);
  }
  for (const extra of [
    {publicRevealKind:"expose" as const},{publicRevealTitles:"Wall of Static"},
    {exposedServerLabels:"HQ ICE 1"},
  ]) {
    const faulty={...start!,publicPayload:{...start!.publicPayload,...extra}};
    expect(result(faulty).diagnostic).toBe("chosen-exposure-invalid");
    const html=render([faulty]);
    expect(markupElementTexts(html,"li",undefined,true)).toEqual([]);
    expect(html).toMatch(/data-chronicle-diagnostic="(?:invalid_receipt|invalid_part|duplicate_receipt)"/);
  }
  expect(render([start!,finish!,finish!])).toBe(render([start!,finish!]));
  const changedDelivery={...finish!,publicPayload:{...finish!.publicPayload,revealedCount:2}};
  expect(render([start!,finish!,changedDelivery])).toContain('data-chronicle-error="conflicting_delivery"');
  const revision={...finish!,historyRevision:(finish!.historyRevision??0)+1};
  expect(markupElementTexts(render([start!,revision]),"li",undefined,true)).toEqual(markupElementTexts(render([start!,finish!]),"li",undefined,true));
  expect(render([start!,finish!,revision])).toContain('data-chronicle-error="ambiguous_history"');
  const inherited={label:"9",title:"synthetic inherited ordinal",clicks:1,start:9,end:9};
  expect(formatChronicleEvent(finish!,"observer",{cardPresentationsById:cards,translate:t,actionUse:inherited}).actionUse).toBeUndefined();
  // Independent outcomes remain visible even if the primary receipt is invalid.
  const independent:PublicGameEvent={...mutations[4]!,publicPayload:{...mutations[4]!.publicPayload,
    resolvedEffects:[
      {effectId:0,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
      {effectId:1,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
      {effectId:2,kind:"lose_credits",side:"corp",visibility:"public",sourceDefinitionId:491,amount:2,paidCredits:2,reason:"damage_prevention_surcharge_paid"},
    ]}};
  const independentText=accessibleCreditText(render([independent]));
  expect(independentText.split(t("details.hostedAdded",{amount:3,source:cards[223]!.title})).length-1).toBe(2);
  expect(independentText.split(t("details.paidPreventionSurcharge",{source:cards[491]!.title,amount:2,total:2})).length-1).toBe(1);
  const validIndependent:PublicGameEvent={...finish!,publicPayload:{...finish!.publicPayload,resolvedEffects:independent.publicPayload.resolvedEffects!}};
  const validText=accessibleCreditText(render([start!,validIndependent]));
  expect(validText.split(t("details.hostedAdded",{amount:3,source:cards[223]!.title})).length-1).toBe(2);
  expect(validText.split(t("details.paidPreventionSurcharge",{source:cards[491]!.title,amount:2,total:2})).length-1).toBe(1);
  expect(markupElementTexts(render([start!,validIndependent]),"li",undefined,true)).toEqual([
    language.en.paid,language.en.count(3),...ids.map((id,i)=>language.en.target(cards[id]!.title,language.en.locations[i]!))
  ]);
  const paidLocal:PublicGameEvent={...mutations[4]!,publicPayload:{...mutations[4]!.publicPayload,actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2}};
  expect(result(paidLocal).actionUse).toMatchObject({clicks:1,start:2,end:2});
  expect(markupElementTexts(render([paidLocal]),"span",{name:"aria-label",value:t("actionUse.single",{start:2})})).toHaveLength(1);
});


// Controlled mutation of a real native selected result: both phase and part
// are removed, while the independent native source marker remains intact.
it.each(["direct","panel"] as const)("Codex counterprobe: damaged chosen exposure stays diagnosed (%s)",mode=>{
  const locale="en",cards=catalog(locale);
  const t=createTranslator({locale,messages:en,namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const f=chosenExposureFixture("codex-chosen-missing-markers");
  const started=playChosenExposure(f.state,f.sourceIds[0]!);
  const ended=resolveChosenExposure(started,f.targetIds);
  const [start,finish]=project(ended,f.state,"observer");
  expect(start).toBeDefined(); expect(finish).toBeDefined();
  const damaged:PublicGameEvent={...finish!,publicPayload:{...finish!.publicPayload}};
  delete damaged.publicPayload.exposureChroniclePhase;
  delete damaged.publicPayload.chronicleParts;
  expect(damaged.publicPayload.exposureChronicleSourceDefinitionId).toBeDefined();
  expect(damaged.publicPayload.hiddenZoneAction).toBe("multi_expose_installed_corp_cards");
  const unbound:PublicGameEvent={...damaged,publicPayload:{...damaged.publicPayload}};
  delete unbound.publicPayload.exposureChronicleSourceDefinitionId;
  expect(hasChosenExposureClaim(unbound)).toBe(false);
  expect(hasChosenExposureClaim({...damaged,publicPayload:{...damaged.publicPayload,hiddenZoneAction:"expose_installed_card_review"}})).toBe(false);
  expect(hasChosenExposureClaim({...unbound,publicPayload:{...unbound.publicPayload,hiddenZoneAction:"expose_installed_cards_single_fort"}})).toBe(false);
  if(mode==="direct"){
    expect(formatChronicleEvent(damaged,"observer",{cardPresentationsById:cards,translate:t}).diagnostic).toBe("chosen-exposure-invalid");
  } else {
    const html=renderToStaticMarkup(
      <IntlProvider locale={locale} messages={en} timeZone="UTC"><ChroniclePanel events={[start!,damaged]} side="observer"
        cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode="simple"
        cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
    expect(html).toMatch(/data-chronicle-diagnostic="(?:invalid_receipt|invalid_part|duplicate_receipt)"/);
  }
});

const fortLanguage = {
  de:{paid:"3 Credits bezahlt",fortOpen:"Auswahl des Forts offen",targetOpen:"Auswahl der aufzudeckenden Karten in Remote 1 offen",empty:"Aufgedeckte Karten in Remote 1: 0",loc:(i:number)=>`Remote 1 · ICE ${i+1}`},
  en:{paid:"3 credits paid",fortOpen:"Selection of data fort pending",targetOpen:"Selection of cards to expose in Remote 1 pending",empty:"Exposed cards in Remote 1: 0",loc:(i:number)=>`Remote 1 · ICE ${i+1}`},
  fr:{paid:"3 crédits payés",fortOpen:"Sélection du fort de données en attente",targetOpen:"Sélection des cartes à exposer dans Serveur distant 1 en attente",empty:"Cartes exposées dans Serveur distant 1 : 0",loc:(i:number)=>`Serveur distant 1 · glace ${i+1}`},
};
it.each(["de","en","fr"] as const)("fort chosen native 0/1/5 and decline: exact facts and replay panels (%s)",locale=>{
  const cards=catalog(locale), text=language[locale], fort=fortLanguage[locale];
  const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const card=(id:number)=>cards[id]!.title;
  const render=(events:PublicGameEvent[],side:typeof sides[number],detailMode:typeof modes[number])=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side}
      cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode}
      cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  for(const count of ["none",0,1,5] as const){
    const f=chosenFortExposureFixture(`fort-panel-${count}`);
    const started=playChosenExposure(f.state,f.sourceIds[0]!);
    const middle=chooseExposureFort(started,count==="none"?"none":"r1");
    const ended=count==="none"?middle:resolveChosenExposure(middle,f.targetIds.slice(0,count).reverse());
    const second=count===5?playChosenExposure(ended,f.sourceIds[1]!):undefined;
    const secondEnd=second?chooseExposureFort(second,"none"):undefined;
    for(const observed of [started,middle,...(count==="none"?[]:[ended]),...(second&&secondEnd?[second,secondEnd]:[])]){
      const replay=replayEvents(f.state,observed.eventLog.slice(f.state.eventLog.length));
      expect(replay).toMatchObject({ok:true,actualFinalStateHash:hashState(observed)});
      for(const side of sides){
        const events=project(observed,f.state,side);const plan=chronicleSequencePresentation(events,cards);
        expect(plan.diagnostics).toEqual([]);
        const groups=[...plan.resultLists.listsByAnchor.values()].flat().filter(list=>list.steps[0]?.step.part.receipt.kind==="exposure");
        expect(groups).toHaveLength(observed===second||observed===secondEnd?2:1);
        const expectedRows:string[][]=[], headings:string[]=[];
        for(const [index,list] of groups.entries()){
          const stage=index===0?(observed===started?"fort":observed===middle&&count!=="none"?"target":"done"):(observed===second?"fort":"done");
          const n=index===0?count:"none";
          const ident=publicEventIdentity(list.anchor);
          const expected=[{key:`${ident.historyRevision}:${ident.eventId}:play-cost`,text:fort.paid,cardDefinitionIds:[]},
            ...(stage==="fort"?[{key:"exposure:fort-selection",text:fort.fortOpen,cardDefinitionIds:[],pending:true}]:stage==="target"?[{key:"exposure:selection",text:fort.targetOpen,cardDefinitionIds:[],pending:true}]:
              [{key:"exposure:count",text:n===0?fort.empty:text.count(n==="none"?0:n),cardDefinitionIds:[]},...(typeof n==="number"?Array.from({length:n},(_,i)=>({key:`exposure:target:${i}`,text:text.target(card(491),fort.loc(n-1-i)),cardDefinitionIds:[491]})):[])])];
          const item=formatChronicleResultList(list,cards,t);expect(item.title).toBe(text.play(card(169)));expect(item.resultLines).toEqual(expected);
          expect(item.actionUse).toMatchObject({clicks:1,start:index+1,end:index+1});
          expectedRows.push(expected.map(row=>row.text));headings.push(item.title);
          for(const [j,{event}] of list.steps.entries()){
            const direct=formatChronicleEvent(event,side,{cardPresentationsById:cards,translate:t});
            if(j===0)expect(direct.resultLines?.map(r=>r.text)).toEqual([fort.paid,fort.fortOpen]);
            else {expect(direct.actionUse).toBeUndefined();expect(direct.title).toBe(text.source(card(169)));
              if(event.publicPayload.exposureChroniclePhase==="fortSelected")expect(direct.resultLines?.map(r=>r.text)).toEqual([fort.targetOpen]);
              else expect(direct.resultLines?.map(r=>r.text)).toEqual(expected.slice(1).map(r=>r.text));}
          }
        }
        for(const e of events)for(const id of [...f.targetIds,...f.unselectedIds])expect(JSON.stringify(e.publicPayload)).not.toContain(id);
        for(const mode of modes){
          const html=render(events,side,mode);expect(markupElementTexts(html,"li",undefined,true)).toEqual([...expectedRows].reverse().flat());
          expect(markupElementTexts(html,"strong",undefined,true)).toEqual(headings);
          expect(render(project(replay.state,f.state,side),side,mode)).toBe(html);
          for(let ordinal=1;ordinal<=groups.length;ordinal++)expect(markupElementTexts(html,"span",{name:"aria-label",value:t("actionUse.single",{start:ordinal})})).toHaveLength(1);
          expect(accessibleCreditText(html)).not.toContain(card(578));expect(accessibleCreditText(html)).not.toContain(card(117));
        }
      }
    }
  }
});

it("fort chosen invalid claims, real local facts and delivery boundaries (synthetic mutations)",()=>{
  const locale="en",cards=catalog(locale),fort=fortLanguage.en,text=language.en;
  const t=createTranslator({locale,messages:en,namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const f=chosenFortExposureFixture("fort-counterprobes");const start=playChosenExposure(f.state,f.sourceIds[0]!);
  const middle=chooseExposureFort(start,"r1"),end=resolveChosenExposure(middle,[f.targetIds[1]!,f.targetIds[0]!]);
  const [a,b,c]=project(end,f.state,"observer");
  const direct=(e:PublicGameEvent)=>formatChronicleEvent(e,"observer",{cardPresentationsById:cards,translate:t});
  const render=(events:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={en} timeZone="UTC"><ChroniclePanel events={events} side="observer" cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode="simple" cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  const rows=(events:PublicGameEvent[])=>markupElementTexts(render(events),"li",undefined,true);
  const finalRows=[text.count(2),text.target(cards[491]!.title,fort.loc(1)),text.target(cards[491]!.title,fort.loc(0))];
  expect(rows([a!,b!,c!])).toEqual([fort.paid,...finalRows]);
  expect(rows([c!])).toEqual(finalRows);
  expect(rows([b!])).toEqual([fort.targetOpen]);
  expect(rows([a!,c!])).toEqual([...finalRows,fort.paid,fort.fortOpen]);
  expect(chronicleSequencePresentation([a!,c!],cards).diagnostics).not.toEqual([]);
  const malformed:PublicGameEvent[]=[{...a!,publicPayload:{...a!.publicPayload,serverId:"r1"}},
    {...b!,publicPayload:{...b!.publicPayload,publicRevealDefinitionIds:"491"}},
    {...c!,publicPayload:{...c!.publicPayload,revealedCount:1}},
    {...c!,publicPayload:{...c!.publicPayload,exposedPositionKeys:"ice:0,ice:0"}},
    {...c!,publicPayload:{...c!.publicPayload,chronicleParts:[...c!.publicPayload.chronicleParts!,...c!.publicPayload.chronicleParts!]}},
    ...[a!,b!,c!].map(e=>{const bad=structuredClone(e);delete bad.publicPayload.exposureChroniclePhase;delete bad.publicPayload.chronicleParts;return bad;})];
  for(const e of malformed){expect(hasChosenExposureClaim(e)).toBe(true);expect(direct(e).diagnostic).toBe("chosen-exposure-invalid");expect(render([e])).toMatch(/data-chronicle-diagnostic="(?:invalid_receipt|invalid_part|duplicate_receipt)"/);}
  const mismatched:PublicGameEvent={...b!,publicPayload:{...b!.publicPayload,serverId:"rd"}};
  expect(chronicleSequencePresentation([a!,mismatched,c!],cards).diagnostics).not.toEqual([]);
  expect(render([a!,b!,c!,c!])).toBe(render([a!,b!,c!]));
  expect(render([a!,b!,c!,{...c!,publicPayload:{...c!.publicPayload,revealedCount:0}}])).toContain('data-chronicle-error="conflicting_delivery"');
  const revision={...c!,historyRevision:(c!.historyRevision??0)+1};expect(rows([a!,b!,revision])).toEqual(rows([a!,b!,c!]));expect(render([a!,b!,c!,revision])).toContain('data-chronicle-error="ambiguous_history"');
  const independent:PublicGameEvent={...malformed.at(-1)!,publicPayload:{...malformed.at(-1)!.publicPayload,
    actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2,
    resolvedEffects:[{effectId:0,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},{effectId:1,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},{effectId:2,kind:"lose_credits",side:"corp",visibility:"public",sourceDefinitionId:491,amount:2,paidCredits:2,reason:"damage_prevention_surcharge_paid"}]}};
  const independentText=accessibleCreditText(render([independent]));
  expect(independentText.split(t("details.hostedAdded",{amount:3,source:cards[223]!.title})).length-1).toBe(2);
  expect(independentText.split(t("details.paidPreventionSurcharge",{source:cards[491]!.title,amount:2,total:2})).length-1).toBe(1);
  expect(direct(independent).actionUse).toMatchObject({clicks:1,start:2,end:2});
  expect(markupElementTexts(render([independent]),"span",{name:"aria-label",value:t("actionUse.single",{start:2})})).toHaveLength(1);
});
