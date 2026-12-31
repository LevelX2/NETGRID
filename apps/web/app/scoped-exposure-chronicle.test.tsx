import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { publicEventIdentity, type GameState, type PublicGameEvent } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { scopedExposureMinimal, scopedExposureVariants, secondScopePlay, choose as chooseScope } from "../../../tests/chrysalid-matrix/what-you-dont-know/fixture";
import { scopedDistinctMinimal } from "../../../tests/chrysalid-matrix/requisition-form-rebuild/fixture";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList, hasHqBreachExposureClaim } from "../features/chronicle/model/result-list";
import { chronicleDeliveries } from "../features/chronicle/model/chronicle-deliveries";
import { formatChronicleEffectItems } from "../features/chronicle/model/effects";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import { markupAttributes, markupElementTexts } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages={de,en,fr};
const language={
  de:{badge:(n:number)=>n+". Aktion in diesem Zug",invalid:(n:number)=>"Bei Ereignis "+n+" lassen sich die Ergebnisse nicht eindeutig zuordnen.",
    missing:(n:number)=>"Der Anfang des Ablaufs bei Ereignis "+n+" liegt vor diesem Ausschnitt.",gap:(n:number)=>"Im Ablauf bei Ereignis "+n+" fehlen Schritte. Die vorhandenen Ergebnisse werden einzeln angezeigt.",
    conflict:"Der Spielverlauf enthält widersprüchliche Angaben. Die Chronik kann nicht angezeigt werden.",hosted:(s:string)=>"3 Credits auf "+s+" gelegt.",paid:(n:number)=>n===1?"1 Credit bezahlt":n+" Credits bezahlt",play:(s:string)=>s+" gespielt:",source:(s:string)=>s+":",
    fort:"Auswahl des Forts offen",selection:"Auswahl der aufzudeckenden Karten offen",prevention:"Aufdeckung: Präventionsentscheidung offen",
    pass:"Korp: auf Prävention verzichtet",use:(s:string)=>"Korp: 1 Credit an "+s+" für Prävention bezahlt",rez:(s:string)=>"Korp: "+s+" für 0 Credits gerezzt",
    count:(n:number)=>"Aufgedeckte Karten: "+n,review:"Ansicht der aufgedeckten Karten offen",closed:"Ansicht der aufgedeckten Karten abgeschlossen",
    target:(s:string,l:string)=>s+" bei "+l+" vorübergehend offengelegt",locations:["Remote 1 · ICE 1","Remote 1 · ICE 2","Remote 1 · Root 1","F&E · ICE 1"]},
  en:{badge:(n:number)=>"Action "+n+" this turn",invalid:(n:number)=>"The results at event "+n+" cannot be matched reliably.",
    missing:(n:number)=>"The sequence at event "+n+" started before this window.",gap:(n:number)=>"Steps are missing from the sequence at event "+n+". Available results are shown separately.",
    conflict:"The game history contains conflicting information. The chronicle cannot be displayed.",hosted:(s:string)=>"Added 3 credits to "+s+".",paid:(n:number)=>n===1?"1 credit paid":n+" credits paid",play:(s:string)=>s+" played:",source:(s:string)=>s+":",
    fort:"Selection of data fort pending",selection:"Selection of cards to expose pending",prevention:"Exposure: prevention decision pending",
    pass:"Corp: declined prevention",use:(s:string)=>"Corp: 1 credit paid to "+s+" for prevention",rez:(s:string)=>"Corp: "+s+" rezzed for 0 credits",
    count:(n:number)=>"Exposed cards: "+n,review:"Review of exposed cards pending",closed:"Review of exposed cards completed",
    target:(s:string,l:string)=>s+" temporarily exposed at "+l,locations:["Remote 1 · ICE 1","Remote 1 · ICE 2","Remote 1 · Root 1","R&D · ICE 1"]},
  fr:{badge:(n:number)=>"Action "+n+" ce tour-ci",invalid:(n:number)=>"Impossible d’attribuer avec certitude les résultats de l’événement "+n+".",
    missing:(n:number)=>"La séquence de l’événement "+n+" a commencé avant cet extrait.",gap:(n:number)=>"Il manque des étapes dans la séquence de l’événement "+n+". Les résultats disponibles sont affichés séparément.",
    conflict:"L’historique de la partie contient des informations contradictoires. Impossible d’afficher la chronique.",hosted:(s:string)=>"3 crédits placés sur "+s+".",paid:(n:number)=>n===1?"1 crédit payé":n+" crédits payés",play:(s:string)=>s+" joué :",source:(s:string)=>s+" :",
    fort:"Sélection du fort de données en attente",selection:"Sélection des cartes à exposer en attente",prevention:"Exposition : prévention en attente",
    pass:"Corpo : a renoncé à la prévention",use:(s:string)=>"Corpo : 1 crédit payé à "+s+" pour la prévention",rez:(s:string)=>"Corpo : "+s+" rezzé pour 0 crédit",
    count:(n:number)=>"Cartes exposées : "+n,review:"Consultation des cartes exposées en cours",closed:"Consultation des cartes exposées terminée",
    target:(s:string,l:string)=>s+" temporairement exposé à "+l,locations:["Serveur distant 1 · glace 1","Serveur distant 1 · glace 2","Serveur distant 1 · racine 1","R&D · glace 1"]},
};
const sides=["runner","corp","observer"] as const;
const modes=["simple","medium","full"] as const;
function project(state:GameState,initial:GameState,side:typeof sides[number]){
  return (side==="observer"?state.eventLog.map(event=>spectatorEvent(projectEngineEventToPublicEvent(event))):
    getPlayerView(state,side).publicEvents).filter(event=>event.stateVersionAfter>initial.stateVersion);
}
function catalog(locale:keyof typeof messages){
  return Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));
}
type Row={key:string,text:string,cardDefinitionIds:number[],pending?:true};
type Locale=keyof typeof messages;
const row=(key:string,label:string,ids:number[]=[],pending=false):Row=>({key,text:label,cardDefinitionIds:ids,...(pending&&{pending:true})});
const key=(e:PublicGameEvent,suffix:string)=>{const i=publicEventIdentity(e);return i.historyRevision+":"+i.eventId+":"+suffix;};
const action=(locale:Locale,n:number)=>({label:String(n),title:language[locale].badge(n),clicks:1,start:n,end:n});
function badges(html:string):string[] {
  // The actual action badges are focusable accessible images (role=img,
  // tabindex=0); ordinary credit icons are not focusable. Do not select by
  // expected text or CSS class. Preserve all badge labels in document order.
  const walk=(nodes:DefaultTreeAdapterTypes.ChildNode[]):string[]=>nodes.flatMap(node=>{
    if(!("tagName" in node)) return [];
    const attr=(name:string)=>node.attrs.find(a=>a.name===name)?.value;
    return [...(attr("role")==="img"&&attr("tabindex")==="0"?[attr("aria-label")??"<unlabelled>"]:[]),...walk(node.childNodes)];
  });
  return walk(parseFragment(html).childNodes);
}
function ui(locale:Locale) {
  const cards=catalog(locale), text=language[locale], t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const card=(id:number)=>cards[id]!.title;
  const render=(events:PublicGameEvent[],side:typeof sides[number],detailMode:typeof modes[number])=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side}
      cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode}
      cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  return {cards,text,t,card,render};
}
it.each(["de","en","fr"] as const)("scope Exposure: exact native/prior-independent lists and replay (%s)",locale=>{
  const {cards,text,t,card,render}=ui(locale);
  const selection=(distinct:boolean)=>row("exposure:selection",distinct?text.selection:text.fort,[],true);
  const prevention=row("exposure:prevention",text.prevention,[],true);
  const review=row("exposure:review",text.review,[],true);
  const closed=row("exposure:closed",text.closed);
  const result=(targets:readonly (readonly [number,number])[])=>[row("exposure:count",text.count(targets.length)),
    ...targets.map(([id,location],i)=>row("exposure:target:"+i,text.target(card(id),text.locations[location]!),[id]))];
  type Stage={kind:"selection"|"prevention"|"review"|"zero"|"closed";reaction?:"use"|"pass"|"rez";targets?:readonly (readonly [number,number])[]};
  const check=(initial:GameState,states:GameState[],source:number,cost:number,ordinal:number,stages:Stage[],heapGrant=false)=>{
    expect(states).toHaveLength(stages.length);
    for(const [index,state] of states.entries()){
      const replay=replayEvents(initial,state.eventLog.slice(initial.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      for(const side of sides){
        const events=project(state,initial,side);
        expect(events).toHaveLength(index+1);
        expect(events.every(e=>!hasHqBreachExposureClaim(e))).toBe(true);
        const plan=chronicleSequencePresentation(events,cards);
        expect(plan.diagnostics).toEqual([]);
        const groups=[...plan.resultLists.listsByAnchor.values()].flat();
        expect(groups).toHaveLength(1);
        const paid=row(key(events[0]!,"play-cost"),text.paid(cost));
        let accumulated:Row[]=[paid];
        let local:Row[]=[];
        for(let i=0;i<=index;i++){
          const stage=stages[i]!;
          local=i===0?[paid]:[];
          if(stage.reaction){
            const r=row(key(events[i]!,"reaction"),stage.reaction==="pass"?text.pass:stage.reaction==="use"?text.use(card(114)):text.rez(card(114)),stage.reaction==="pass"?[]:[114]);
            accumulated.push(r);local.push(r);
          }
          if(stage.kind==="selection") local.push(selection(source===1072));
          if(stage.kind==="prevention") local.push(prevention);
          if(stage.kind==="review") local.push(...result(stage.targets!),review);
          if(stage.kind==="zero") local.push(...result([]));
          if(stage.kind==="closed") local.push(closed);
          // Expectations are prescribed above; only event identities supply stable row keys.
          if(i===index){
            if(stage.kind==="closed") accumulated.push(...result(stages[i-1]!.targets!),closed);
            else accumulated.push(...local.filter(r=>r!==paid && !r.key.endsWith(":reaction")));
          }
        }
        const item=formatChronicleResultList(groups[0]!,cards,t);
        expect(item.title).toBe(text.play(card(source)));
        expect(item.resultLines).toEqual(accumulated);
        expect(item.actionUse).toEqual(action(locale,ordinal));
        const direct=formatChronicleEvent(events[index]!,side,{cardPresentationsById:cards,translate:t});
        expect(direct.title).toBe(index===0?text.play(card(source)):text.source(card(source)));
        const grantTitle=t("details.heapTopPrepPlayedAndRemoved",{source:card(1300)});
        expect(direct.resultLines).toEqual(heapGrant&&index===0?[...local,row("exposure:local",grantTitle,[source])]:local);
        expect(direct.actionUse).toEqual(index===0?action(locale,ordinal):undefined);
        for(const detailMode of modes){
          const html=render(events,side,detailMode);
          expect(markupElementTexts(html,"li",undefined,true)).toEqual(accumulated.map(r=>r.text));
          expect(markupElementTexts(html,"strong",undefined,true)).toEqual(heapGrant?[grantTitle,text.play(card(source))]:[text.play(card(source))]);
          expect(badges(html)).toEqual([text.badge(ordinal)]);
          expect(render(project(replay.state,initial,side),side,detailMode)).toBe(html);
        }
      }
    }
  };
  const clean=scopedExposureMinimal();
  check(clean.s,[clean.opened,clean.reviewed,clean.done],1071,1,1,[{kind:"selection"},{kind:"review",targets:[[449,0],[449,1]]},{kind:"closed"}]);
  const two=scopedExposureMinimal(false,491,true);
  const second=secondScopePlay(two), secondEnd=chooseScope(second.opened,"runner","fort_archives");
  const twoReplay=replayEvents(two.s,secondEnd.eventLog.slice(two.s.eventLog.length));
  expect(twoReplay.ok).toBe(true);
  expect(twoReplay.actualFinalStateHash).toBe(hashState(secondEnd));
  for (const side of sides) {
    const events=project(secondEnd,two.s,side);
    const plan=chronicleSequencePresentation(events,cards);
    expect(plan.diagnostics).toEqual([]);
    const groups=[...plan.resultLists.listsByAnchor.values()].flat();
    expect(groups).toHaveLength(2);
    const expected=[
      [row(key(events[0]!,"play-cost"),text.paid(1)),...result([[449,0],[449,1]]),closed],
      [row(key(events[3]!,"play-cost"),text.paid(1)),...result([])]
    ];
    for(const [i,g] of groups.entries()){
      const item=formatChronicleResultList(g,cards,t);
      expect(item.title).toBe(text.play(card(1071)));
      expect(item.resultLines).toEqual(expected[i]);
      expect(item.actionUse).toEqual(action(locale,i+1));
    }
    for (const mode of modes) {
      const html=render(events,side,mode);
      expect(markupElementTexts(html,"li",undefined,true)).toEqual([...expected[1]!,...expected[0]!].map(r=>r.text));
      expect(markupElementTexts(html,"strong",undefined,true)).toEqual([text.play(card(1071)),text.play(card(1071))]);
      expect(badges(html)).toEqual([text.badge(2),text.badge(1)]);
      expect(render(project(twoReplay.state,two.s,side),side,mode)).toBe(html);
    }
  }
  const mixed=scopedExposureMinimal(true);
  const hiddenTwin=scopedExposureMinimal(true,435);
  const distinctTwin=scopedDistinctMinimal("mixed",true), distinctOriginal=scopedDistinctMinimal("mixed");
  // An unselected concealed definition cannot change the Runner or true
  // observer presentation; the Korp can know its own concealed board.
  for(const side of ["runner","observer"] as const) for(const mode of modes){
    const first=render(project(mixed.done,mixed.s,side),side,mode);
    expect(render(project(hiddenTwin.done,hiddenTwin.s,side),side,mode)).toBe(first);
    const second=render(project(distinctOriginal.done,distinctOriginal.success,side),side,mode);
    expect(render(project(distinctTwin.done,distinctTwin.success,side),side,mode)).toBe(second);
  }
  for(const [initial,end,privateIds] of [[mixed.s,mixed.done,[mixed.source,mixed.inner,mixed.outer,mixed.other,mixed.contents,mixed.preventer!]], [distinctOriginal.success,distinctOriginal.done,[distinctOriginal.source,distinctOriginal.root,distinctOriginal.ice,distinctOriginal.other,distinctOriginal.unselected,distinctOriginal.preventer!]]] as const)
    for(const side of sides) for(const event of project(end,initial,side)){
      for(const id of privateIds) expect(JSON.stringify(event.publicPayload.chronicleParts)).not.toContain(id);
    }

  check(mixed.s,[mixed.opened,mixed.selected,mixed.blocked!,mixed.reviewed,mixed.done],1071,1,1,[{kind:"selection"},{kind:"prevention"},{kind:"prevention",reaction:"use"},{kind:"review",reaction:"pass",targets:[[449,1]]},{kind:"closed"}]);
  for(const name of ["rez","allPrevented","empty","known"] as const){
    const f=scopedExposureVariants(name);
    const stages:Stage[]=name==="rez"?[{kind:"selection"},{kind:"prevention"},{kind:"prevention",reaction:"rez"},{kind:"prevention",reaction:"use"},{kind:"review",reaction:"pass",targets:[[449,1]]},{kind:"closed"}]:
      name==="allPrevented"?[{kind:"selection"},{kind:"prevention"},{kind:"prevention",reaction:"use"},{kind:"zero",reaction:"use"}]:
      name==="empty"?[{kind:"selection"},{kind:"zero"}]:[{kind:"selection"},{kind:"review",targets:[[449,0]]},{kind:"closed"}];
    check(f.s,f.steps,1071,1,1,stages);
  }
  for(const name of ["mixed","multiple","zero","none"] as const){
    const f=scopedDistinctMinimal(name);
    const stages:Stage[]=name==="mixed"?[{kind:"selection"},{kind:"prevention"},{kind:"prevention",reaction:"use"},{kind:"review",reaction:"pass",targets:[[435,3]]},{kind:"closed"}]:
      name==="multiple"?[{kind:"selection"},{kind:"review",targets:[[1001,2],[435,3]]},{kind:"closed"}]:
      name==="zero"?[{kind:"selection"},{kind:"zero"}]:[{kind:"zero"}];
    // A real Archives run consumes the first click before the scoped Prep.
    expect(f.success.runner.clicks).toBe(f.state.runner.clicks-1);
    expect(f.opened.runner.clicks).toBe(f.state.runner.clicks-2);
    check(f.success,f.steps,1072,2,2,stages);
  }
  // Controlled initial Heap location and installed Grant. Everything from
  // the real offered play to review/done or true null uses native actions.
  const heapIce=scopedExposureMinimal(true,491,false,true);
  expect(heapIce.s.cardInstances[heapIce.source]!.zone).toEqual({side:"runner",zone:"heap"});
  expect(heapIce.opened.cardInstances[heapIce.source]!.zone).toEqual({side:"special",zone:"removed_from_game",visibility:"public"});
  expect(heapIce.playOffer.payload).toMatchObject({runnerHeapTopPlayGrantSourceId:heapIce.grant,runnerHeapTopPlayGrantDefinitionId:1300});
  expect(heapIce.opened.runner.clicks).toBe(heapIce.s.runner.clicks-1);
  check(heapIce.s,[heapIce.opened,heapIce.selected,heapIce.blocked!,heapIce.reviewed,heapIce.done],1071,1,1,
    [{kind:"selection"},{kind:"prevention"},{kind:"prevention",reaction:"use"},{kind:"review",reaction:"pass",targets:[[449,1]]},{kind:"closed"}],true);
  const heapDistinct=scopedDistinctMinimal("mixed",false,true);
  expect(heapDistinct.success.cardInstances[heapDistinct.source]!.zone).toEqual({side:"runner",zone:"heap"});
  expect(heapDistinct.opened.cardInstances[heapDistinct.source]!.zone).toEqual({side:"special",zone:"removed_from_game",visibility:"public"});
  expect(heapDistinct.playOffer.payload).toMatchObject({runnerHeapTopPlayGrantSourceId:heapDistinct.grant,runnerHeapTopPlayGrantDefinitionId:1300});
  expect(heapDistinct.success.runner.clicks).toBe(heapDistinct.state.runner.clicks-1);
  expect(heapDistinct.opened.runner.clicks).toBe(heapDistinct.state.runner.clicks-2);
  check(heapDistinct.success,heapDistinct.steps,1072,2,2,
    [{kind:"selection"},{kind:"prevention"},{kind:"prevention",reaction:"use"},{kind:"review",reaction:"pass",targets:[[435,3]]},{kind:"closed"}],true);
  const heapEmpty=scopedExposureVariants("empty",true), heapNone=scopedDistinctMinimal("none",false,true);
  expect(heapEmpty.opened.cardInstances[heapEmpty.source]!.zone.zone).toBe("removed_from_game");
  expect(heapNone.opened.cardInstances[heapNone.source]!.zone.zone).toBe("removed_from_game");
  check(heapEmpty.s,heapEmpty.steps,1071,1,1,[{kind:"selection"},{kind:"zero"}],true);
  check(heapNone.success,heapNone.steps,1072,2,2,[{kind:"zero"}],true);
},20_000);

// Each malformed event is a controlled synthetic presentation mutation of
// an actual native receipt, never asserted to be a legal engine transition.
it.each(["de","en","fr"] as const)("scope Exposure: exact negative, cut and delivery matrix (%s)",locale=>{
  const {cards,text,t,card,render}=ui(locale);
  const f=scopedExposureMinimal(true), zero=scopedExposureVariants("empty"), rez=scopedExposureVariants("rez"), noCandidates=scopedDistinctMinimal("none");
  const source=card(1071);
  const heapA=scopedExposureMinimal(true,491,false,true), heapB=scopedDistinctMinimal("mixed",false,true);
  const bad=(e:PublicGameEvent, changes:Partial<PublicGameEvent["publicPayload"]>)=>({...e,publicPayload:{...e.publicPayload,...changes}});
  const direct=(e:PublicGameEvent, side:typeof sides[number], inherited=false)=>formatChronicleEvent(e,side,{
    cardPresentationsById:cards,translate:t,...(inherited&&{actionUse:action(locale,9)})
  });
  const resultRows=[row("exposure:count",text.count(1)),row("exposure:target:0",text.target(card(449),text.locations[1]!),[449])];
  const pending=row("exposure:review",text.review,[],true), closed=row("exposure:closed",text.closed);
  const selection=row("exposure:selection",text.fort,[],true), prevention=row("exposure:prevention",text.prevention,[],true);
  type Diag="invalid_part"|"invalid_receipt"|"duplicate_receipt"|"step_gap"|"missing_start";
  type D={event:PublicGameEvent,code:Diag};
  const description=(d:D)=>d.code==="step_gap"?text.gap(d.event.eventId):d.code==="missing_start"?text.missing(d.event.eventId):text.invalid(d.event.eventId);
  type ExpectedList={title:string,rows:Row[],ordinal?:number};
  const compact=(list:ReturnType<typeof formatChronicleResultList>)=>({title:list.title,rows:list.resultLines??[],actionUse:list.actionUse});
  function structured(input:PublicGameEvent[],expected:ExpectedList[],diags:D[]) {
    const plan=chronicleSequencePresentation(input,cards);
    expect(plan.diagnostics).toEqual(diags.map(d=>({...publicEventIdentity(d.event),code:d.code})));
    expect([...plan.resultLists.listsByAnchor.values()].flat().map(g=>compact(formatChronicleResultList(g,cards,t))))
      .toEqual(expected.map(l=>({title:l.title,rows:l.rows,actionUse:l.ordinal===undefined?undefined:action(locale,l.ordinal)})));
  }
  function panel(side:typeof sides[number],input:PublicGameEvent[],rows:string[],headings:string[],ordinals:number[],diags:D[],history?:"conflicting_delivery"|"ambiguous_history"){
    for(const mode of modes){
      const html=render(input,side,mode);
      expect(markupElementTexts(html,"li",undefined,true)).toEqual(rows);
      expect(markupElementTexts(html,"strong",undefined,true)).toEqual(headings);
      expect(badges(html)).toEqual(ordinals.map(text.badge));
      expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual(diags.map(d=>d.code));
      for(const d of diags) {
        expect(markupElementTexts(html,"p",{name:"data-chronicle-diagnostic",value:d.code},true)).toEqual(diags.filter(x=>x.code===d.code).map(description));
      }
      expect(markupAttributes(html,"article","data-chronicle-diagnostic")).toEqual([]);
      expect(markupAttributes(html,"li","data-chronicle-diagnostic")).toEqual([]);
      expect(markupAttributes(html,"p","data-chronicle-error")).toEqual(history?[history]:[]);
      if(history)expect(markupElementTexts(html,"p",{name:"data-chronicle-error",value:history},true)).toEqual([text.conflict]);
      expect(html).not.toContain("synthetic private raw id");
      expect(html).not.toContain("synthetic false title");
    }
  }
  for(const side of sides){
    const events=project(f.done,f.s,side);
    const [opening,selected,paid,review,done]=events as [PublicGameEvent,PublicGameEvent,PublicGameEvent,PublicGameEvent,PublicGameEvent];
    expect(events).toHaveLength(5);
    const z=project(zero.done,zero.s,side)[1]!;
    const rz=project(rez.done,rez.s,side)[2]!;
    const immediateZero=project(noCandidates.done,noCandidates.success,side)[0]!;
    const withoutAlias=(event:PublicGameEvent)=>{const copy={...event,publicPayload:{...event.publicPayload}};delete copy.publicPayload.revealKind;return copy;};
    for(const [initial,end,id,ordinal] of [[heapA.s,heapA.done,1071,1],[heapB.success,heapB.done,1072,2]] as const) {
      const actual=project(end,initial,side),actualOpen=actual[0]!,actualDone=actual.at(-1)!;
      const title=card(id),actualCut=direct(actualDone,side,true);
      expect(actualCut.title).toBe(text.source(title));expect(actualCut.resultLines).toEqual([closed]);
      expect(actualCut.actionUse).toBeUndefined();expect(actualCut.diagnostic).toBeUndefined();
      structured([actualDone],[{title:text.source(title),rows:[closed]}],[{event:actualDone,code:"missing_start"}]);
      panel(side,[actualDone],[closed.text],[text.source(title)],[],[{event:actualDone,code:"missing_start"}]);
      const corrupt=bad(actualOpen,{scopedFortExposureSourceDefinitionId:id===1071?1072:1071});
      const d=direct(corrupt,side,true);
      expect(d.title).toBe(text.invalid(corrupt.eventId));expect(d.diagnostic).toBe("chosen-exposure-invalid");
      expect(d.actionUse).toEqual(action(locale,ordinal));expect(d.resultLines??[]).toEqual([]);
      structured([corrupt],[],[{event:corrupt,code:"invalid_receipt"}]);
      const actualNativeTitle=t("details.heapTopPrepPlayedAndRemoved",{source:card(1300)});
      expect(d.description).toBe(actualNativeTitle);
      panel(side,[corrupt],[],[actualNativeTitle],[ordinal],[{event:corrupt,code:"invalid_receipt"}]);
    }
    const part=review.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="exposure")!;
    const noSource={...review,publicPayload:{...review.publicPayload}};
    delete noSource.publicPayload.scopedFortExposureSourceDefinitionId;
    const noZeroSource={...z,publicPayload:{...z.publicPayload}};
    delete noZeroSource.publicPayload.scopedFortExposureSourceDefinitionId;
    const missing={...review,publicPayload:{...review.publicPayload}};
    delete missing.publicPayload.chronicleParts;
    delete missing.publicPayload.exposureChroniclePhase;
    delete missing.publicPayload.exposureScopeProfile;
    const reviewMutations:{e:PublicGameEvent,codes:Diag[]}[]=[
      {e:bad(review,{chronicleParts:[]}),codes:["invalid_part"]},
      {e:bad(review,{chronicleParts:[part,part]}),codes:["duplicate_receipt","invalid_receipt"]},
      ...[
        bad(review,{scopedFortExposureCount:2}),bad(review,{publicRevealDefinitionIds:"449,449"}),
        bad(review,{exposedPositionKeys:"ice:0"}),bad(review,{exposureScopeProfile:"one_card_each_of_distinct_forts"}),
        bad(review,{exposureChroniclePhase:"scopeResolved"}),bad(review,{publicRevealTitles:"synthetic false title"}),
        bad(review,{exposedServerLabels:"synthetic false location"}),bad(review,{exposedCardInstanceIds:"synthetic private raw id"}),
        bad(review,{hiddenZoneAction:"scoped_exposure_choose_fort"}),bad(review,{chronicleParts:[{...part,owner:"corp"}]}),
        bad(review,{scopedFortExposureSourceDefinitionId:1072}),noSource,bad(review,{revealKind:"reveal"}),withoutAlias(review),
      ].map(e=>({e,codes:["invalid_receipt"] as Diag[]})),
      {e:missing,codes:["invalid_part"]},
    ];
    // Every damaged review receipt still carries an independently bound
    // real Corp pass, but cannot claim a single target, cost or local play.
    for(const {e,codes} of reviewMutations){
      const diags=codes.map(code=>({event:e,code}));
      const d=direct(e,side,true);
      expect(d.diagnostic).toBe("chosen-exposure-invalid");
      expect(d.title).toBe(text.invalid(e.eventId));
      expect(d.resultLines).toEqual([row("exposure:reaction",text.pass)]);
      expect(d.actionUse).toBeUndefined();
      structured([e],[],diags);
      panel(side,[e],[],[text.pass],[],diags);
    }
    // N1-2: all phase boundaries. Real paid use/rez must survive a
    // contradictory primary scope source, but never invent a source/cost.
    for(const [e,reaction,id,ordinal] of [
      [bad(opening,{scopedFortExposureSourceDefinitionId:1072}),undefined,undefined,1],
      [bad(selected,{scopedFortExposureSourceDefinitionId:1072}),undefined,undefined,undefined],
      [bad(paid,{scopedFortExposureSourceDefinitionId:1072}),text.use(card(114)),114,undefined],
      [bad(rz,{scopedFortExposureSourceDefinitionId:1072}),text.rez(card(114)),114,undefined],
      [bad(done,{scopedFortExposureSourceDefinitionId:1072}),undefined,undefined,undefined],
      [bad(z,{scopedFortExposureSourceDefinitionId:1072}),undefined,undefined,undefined],
      [noZeroSource,undefined,undefined,undefined],
      [bad(opening,{revealKind:"expose"}),undefined,undefined,1],
      [bad(selected,{revealKind:"expose"}),undefined,undefined,undefined],
      [bad(paid,{revealKind:"expose"}),text.use(card(114)),114,undefined],
      [bad(rz,{revealKind:"expose"}),text.rez(card(114)),114,undefined],
      [bad(done,{revealKind:"expose"}),undefined,undefined,undefined],
      [bad(z,{revealKind:"reveal"}),undefined,undefined,undefined],
      [withoutAlias(z),undefined,undefined,undefined],
      [bad(immediateZero,{scopedFortExposureSourceDefinitionId:1071}),undefined,undefined,2],
      [bad(immediateZero,{revealKind:"expose"}),undefined,undefined,2],
    ] as const){
      const d=direct(e,side,true),diags:D[]=[{event:e,code:"invalid_receipt"}];
      expect(d.title).toBe(text.invalid(e.eventId));
      expect(d.diagnostic).toBe("chosen-exposure-invalid");
      expect(d.resultLines??[]).toEqual(reaction?[row("exposure:reaction",reaction,id===undefined?[]:[id])]:[]);
      expect(d.actionUse).toEqual(ordinal===undefined?undefined:action(locale,ordinal));
      structured([e],[],diags);
      // The independent native play keeps its own action badge and ordinary
      // action heading, not a fabricated accepted scope-result heading.
      const sourceTitle=ordinal===2?card(1072):source;
      const nativePlay=t("event.cardPlayed",{subject:t(side==="runner"?"actor.you":"actor.runner"),card:sourceTitle});
      panel(side,[e],[],reaction?[reaction]:ordinal?[nativePlay]:[],ordinal?[ordinal]:[],diags);
    }
    // True narrow window, no inferred earlier paid action or badge.
    const openPaid=row(key(opening,"play-cost"),text.paid(1));
    const reviewRows=[row(key(review,"reaction"),text.pass),...resultRows,pending];
    const complete=[openPaid,row(key(paid,"reaction"),text.use(card(114)),[114]),row(key(review,"reaction"),text.pass),...resultRows,closed];
    for(const [e,rows] of [[done,[closed]],[review,reviewRows],[paid,[row(key(paid,"reaction"),text.use(card(114)),[114]),prevention]],[rz,[row(key(rz,"reaction"),text.rez(card(114)),[114]),prevention]]] as const){
      const d=direct(e,side,true),diags:D[]=[{event:e,code:"missing_start"}];
      expect(d.title).toBe(text.source(source));expect(d.diagnostic).toBeUndefined();
      expect(d.resultLines).toEqual(rows);expect(d.actionUse).toBeUndefined();
      structured([e],[{title:text.source(source),rows:[...rows]}],diags);
      panel(side,[e],rows.map(r=>r.text),[text.source(source)],[],diags);
    }
    // A damaged later receipt may not settle earlier valid questions or
    // erase the real payment; group rejection retains separately proven
    // local fragments without reconstructing the damaged target.
    const emptyPart=bad(review,{chronicleParts:[]});
    const emptyDiag:D[]=[{event:emptyPart,code:"invalid_part"}];
    const shortRows=[openPaid,row(key(paid,"reaction"),text.use(card(114)),[114]),prevention];
    structured([opening,selected,paid,emptyPart],[{title:text.play(source),rows:shortRows,ordinal:1}],emptyDiag);
    panel(side,[opening,selected,paid,emptyPart],shortRows.map(r=>r.text),[text.pass,text.play(source)],[1],emptyDiag);
    const wrongCount=bad(review,{scopedFortExposureCount:2}),invalidDiag:D[]=[{event:wrongCount,code:"invalid_receipt"}];
    const paidRows=[row(key(paid,"reaction"),text.use(card(114)),[114]),prevention];
    structured([opening,selected,paid,wrongCount],[{title:text.play(source),rows:[openPaid,selection],ordinal:1},
      {title:text.source(source),rows:[prevention]},{title:text.source(source),rows:paidRows}],invalidDiag);
    panel(side,[opening,selected,paid,wrongCount],[...paidRows.map(r=>r.text),prevention.text,openPaid.text,selection.text],
      [text.pass,text.source(source),text.source(source),text.play(source)],[1],invalidDiag);
    const gap:D[]=[{event:opening,code:"step_gap"}];
    structured([opening,review],[{title:text.play(source),rows:[openPaid,selection],ordinal:1},{title:text.source(source),rows:reviewRows}],gap);
    panel(side,[opening,review],[...reviewRows.map(r=>r.text),openPaid.text,selection.text],[text.source(source),text.play(source)],[1],gap);
    const good=[{title:text.play(source),rows:complete,ordinal:1}];
    structured(events,good,[]);
    panel(side,events,complete.map(r=>r.text),[text.play(source)],[1],[]);
    const repeated=chronicleDeliveries([...events,done]);
    expect("events" in repeated?repeated.events:undefined).toEqual(events);
    panel(side,[...events,done],complete.map(r=>r.text),[text.play(source)],[1],[]);
    const conflict=bad(done,{exposureChroniclePhase:"scopeReview"});
    expect(chronicleDeliveries([...events,conflict]).diagnostic).toEqual({...publicEventIdentity(conflict),code:"conflicting_delivery"});
    panel(side,[...events,conflict],[],[],[],[],"conflicting_delivery");
    const ambiguous={...done,historyRevision:(done.historyRevision??0)+1};
    expect(chronicleDeliveries([...events,ambiguous]).diagnostic).toEqual({...publicEventIdentity(ambiguous),code:"ambiguous_history"});
    panel(side,[...events,ambiguous],[],[],[],[],"ambiguous_history");
    // Monotonic revision on non-overlapping event identities remains a
    // legitimate window. Row keys may reflect the delivered revision.
    const revised=events.map((event,i)=>i===0?event:{...event,historyRevision:1});
    const revisedComplete=[openPaid,row(key(revised[2]!,"reaction"),text.use(card(114)),[114]),row(key(revised[3]!,"reaction"),text.pass),...resultRows,closed];
    structured(revised,[{title:text.play(source),rows:revisedComplete,ordinal:1}],[]);
    panel(side,revised,revisedComplete.map(r=>r.text),[text.play(source)],[1],[]);
    // Distinct independent effects retain both equal physical results,
    // including under malformed primary binding and local action marker.
    const corruptPaid=bad(paid,{chronicleParts:[],actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2,
      resolvedEffects:[
        {effectId:0,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
        {effectId:1,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
      ]});
    const independent=text.hosted(card(223));
    const d=direct(corruptPaid,side,true);
    expect(d.title).toBe(text.invalid(corruptPaid.eventId));expect(d.diagnostic).toBe("chosen-exposure-invalid");
    expect(d.actionUse).toEqual(action(locale,2));
    expect(d.resultLines).toEqual([row("exposure:reaction",text.use(card(114)),[114])]);
    // Independent typed effects have their existing dedicated event-effect
    // formatter, not a second merged title in formatChronicleEvent.
    expect(d.description).toBeUndefined();
    const checkEffects=(input:PublicGameEvent[],e:PublicGameEvent,eventItemSuppressed:boolean)=>{
      const plan=chronicleSequencePresentation(input,cards);
      const present=plan.present(e);
      expect(present.publicPayload.resolvedEffects).toEqual(corruptPaid.publicPayload.resolvedEffects);
      expect(formatChronicleEffectItems(present,side,cards,t,{eventItemSuppressed,omitTurnActorPrefix:true}).map(item=>({
        id:item.id,title:item.title,cardDefinitionId:item.cardDefinitionId,actionUse:item.actionUse,rows:item.resultLines??[],diagnostic:item.diagnostic,
      }))).toEqual([0,1].map(effectId=>({id:e.eventId+":effect:"+effectId,title:independent,cardDefinitionId:223,actionUse:undefined,rows:[],diagnostic:undefined})));
    };
    checkEffects([corruptPaid],corruptPaid,false);
    structured([corruptPaid],[],[{event:corruptPaid,code:"invalid_part"}]);
    panel(side,[corruptPaid],[],[independent,independent,t("event.choiceResolved",{subject:t(side==="corp"?"actor.you":"actor.corp")}),text.use(card(114))],[2],[{event:corruptPaid,code:"invalid_part"}]);
    const validPaid=bad(paid,{resolvedEffects:corruptPaid.publicPayload.resolvedEffects!});
    structured([opening,selected,validPaid,review,done],good,[]);
    checkEffects([opening,selected,validPaid,review,done],validPaid,true);
    panel(side,[opening,selected,validPaid,review,done],complete.map(r=>r.text),[independent,independent,text.play(source)],[1],[]);
  }
});
