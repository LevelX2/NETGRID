import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { publicEventIdentity, RandomPurposeCode, type GameState, type PublicGameEvent } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { expect, it } from "vitest";
import { agendaPoints } from "../../../packages/engine/src/game/win-conditions";
import { agendaPurgeFixture, agendaPurgeDeferredFixture, type AgendaPurgeFixtureMode } from "../../../packages/engine/src/test-fixtures/agenda-purge-chronicle-fixture";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { chronicleDeliveries } from "../features/chronicle/model/chronicle-deliveries";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import { formatChronicleEffectItems } from "../features/chronicle/model/effects";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import { markupAttributes, markupElementTexts } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages={de,en,fr},sides=["runner","corp","observer"] as const,modes=["simple","medium","full"] as const;
type Locale=keyof typeof messages;
const language={
  de:{score:(s:string)=>s+" gewertet:",source:(s:string)=>s+":",points:"2 Agendapunkte erhalten.",
    count:(n:number)=>"Aufgedeckte F&E-Karten: "+n,reveal:(n:number,s:string)=>"F&E "+n+": "+s,
    review:"Runner-Ansicht offen",targets:"Korp-Ziel-/Rez-Variantenwahl für 2 ICE offen",
    installed:(s:string,l:string)=>s+" bei "+l+" installiert und gerezzt; Grundkosten erlassen",
    interrupted:(s:string,l:string)=>"Installation/Rez von "+s+" in "+l+" unterbrochen",
    trash:(s:string)=>s+" offen getrasht",locations:["F&E · ICE 1","Remote 1 · ICE 1","Remote 3 · ICE 1"],forts:["F&E","Remote 1"],
    cost:(i:number,r:number,p:number)=>"Zusatzkosten: "+i+" Installations-Credit"+(i===1?"":"s")+", "+r+" Rez-Credit"+(r===1?"":"s")+", "+p+" Agendapunkt"+(p===1?"":"e"),
    payment:"Tatsächliche Zusatzkosten",closed:"Fähigkeit abgeschlossen",badge:(n:number)=>n+". Aktion in diesem Zug",
    invalid:(n:number)=>"Bei Ereignis "+n+" lassen sich die Ergebnisse nicht eindeutig zuordnen.",
    missing:(n:number)=>"Der Anfang des Ablaufs bei Ereignis "+n+" liegt vor diesem Ausschnitt.",
    gap:(n:number)=>"Im Ablauf bei Ereignis "+n+" fehlen Schritte. Die vorhandenen Ergebnisse werden einzeln angezeigt.",
    conflict:"Der Spielverlauf enthält widersprüchliche Angaben. Die Chronik kann nicht angezeigt werden.",
    hosted:(s:string)=>"3 Credits auf "+s+" gelegt."},
  en:{score:(s:string)=>s+" scored:",source:(s:string)=>s+":",points:"Gained 2 agenda points.",
    count:(n:number)=>"R&D cards revealed: "+n,reveal:(n:number,s:string)=>"R&D "+n+": "+s,
    review:"Runner review pending",targets:"Corp target/rez variant selection pending for 2 ice",
    installed:(s:string,l:string)=>s+" installed and rezzed at "+l+"; base costs waived",
    interrupted:(s:string,l:string)=>"Installation/rez of "+s+" at "+l+" interrupted",
    trash:(s:string)=>s+" trashed face-up",locations:["R&D · ICE 1","Remote 1 · ICE 1","Remote 3 · ICE 1"],forts:["R&D","Remote 1"],
    cost:(i:number,r:number,p:number)=>"Additional costs: "+i+" install credit"+(i===1?"":"s")+", "+r+" rez credit"+(r===1?"":"s")+", "+p+" agenda point"+(p===1?"":"s"),
    payment:"Actual additional costs",closed:"Ability completed",badge:(n:number)=>"Action "+n+" this turn",
    invalid:(n:number)=>"The results at event "+n+" cannot be matched reliably.",
    missing:(n:number)=>"The sequence at event "+n+" started before this window.",
    gap:(n:number)=>"Steps are missing from the sequence at event "+n+". Available results are shown separately.",
    conflict:"The game history contains conflicting information. The chronicle cannot be displayed.",
    hosted:(s:string)=>"Added 3 credits to "+s+"."},
  fr:{score:(s:string)=>s+" noté :",source:(s:string)=>s+" :",points:"2 points de projet reçus.",
    count:(n:number)=>"Cartes de R&D révélées : "+n,reveal:(n:number,s:string)=>"R&D "+n+" : "+s,
    review:"Consultation par le Runner en attente",targets:"Choix des cibles et variantes de rez de la Corpo pour 2 glaces en attente",
    installed:(s:string,l:string)=>s+" installée et rezzée à "+l+" ; coûts de base annulés",
    interrupted:(s:string,l:string)=>"Installation/rez de "+s+" à "+l+" interrompu",
    trash:(s:string)=>s+" détruite face visible",locations:["R&D · glace 1","Serveur distant 1 · glace 1","Serveur distant 3 · glace 1"],forts:["R&D","Serveur distant 1"],
    cost:(i:number,r:number,p:number)=>"Coûts supplémentaires : "+i+" crédit"+(i<=1?"":"s")+" d’installation, "+r+" crédit"+(r<=1?"":"s")+" de rez, "+p+" point"+(p<=1?"":"s")+" de projet",
    payment:"Coûts supplémentaires réels",closed:"Capacité terminée",badge:(n:number)=>"Action "+n+" ce tour-ci",
    invalid:(n:number)=>"Impossible d’attribuer avec certitude les résultats de l’événement "+n+".",
    missing:(n:number)=>"La séquence de l’événement "+n+" a commencé avant cet extrait.",
    gap:(n:number)=>"Il manque des étapes dans la séquence de l’événement "+n+". Les résultats disponibles sont affichés séparément.",
    conflict:"L’historique de la partie contient des informations contradictoires. Impossible d’afficher la chronique.",
    hosted:(s:string)=>"3 crédits placés sur "+s+"."},
};
function badges(html:string):string[] {
  const walk=(nodes:DefaultTreeAdapterTypes.ChildNode[]):string[]=>nodes.flatMap(node=>{
    if(!("tagName" in node))return [];
    const attr=(name:string)=>node.attrs.find(a=>a.name===name)?.value;
    return [...(attr("role")==="img"&&attr("tabindex")==="0"?[attr("aria-label")??"<unlabelled>"]:[]),...walk(node.childNodes)];
  });
  return walk(parseFragment(html).childNodes);
}
function project(state:GameState, initial:GameState,side:typeof sides[number]){
  return (side==="observer"?state.eventLog.map(event=>spectatorEvent(projectEngineEventToPublicEvent(event))):getPlayerView(state,side).publicEvents)
    .filter(event=>event.stateVersionAfter>initial.stateVersion);
}
type Row={key:string,text:string,cardDefinitionIds:number[],pending?:true};
const row=(key:string,label:string,ids:number[]=[],pending=false):Row=>({key,text:label,cardDefinitionIds:ids,...(pending&&{pending:true})});
const action=(locale:Locale,n:number)=>({label:String(n),title:language[locale].badge(n),clicks:1,start:n,end:n});
function ui(locale:Locale){
  const cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));
  const text=language[locale],t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const card=(id:number)=>cards[id]!.title;
  const render=(events:PublicGameEvent[],side:typeof sides[number],detailMode:typeof modes[number])=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side}
      cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode}
      cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
  return {cards,text,t,card,render};
}
type ActualResult={kind:"installed"|"installInterrupted";id:number;location:0|1|2;cost:readonly [number,number,number]}|{kind:"trashed";id:number};
const nativeCases:readonly {mode:AgendaPurgeFixtureMode,revealed:number[],results:ActualResult[],targets:boolean}[]=[
  {mode:"mixed",revealed:[589,590,596],results:[{kind:"installed",id:589,location:0,cost:[1,0,0]},{kind:"installed",id:590,location:1,cost:[0,0,0]},{kind:"trashed",id:596}],targets:true},
  {mode:"duplicate",revealed:[589,589,596],results:[{kind:"installed",id:589,location:0,cost:[1,0,0]},{kind:"installed",id:589,location:1,cost:[0,0,0]},{kind:"trashed",id:596}],targets:true},
  {mode:"variants",revealed:[589,1019,596],results:[{kind:"installed",id:589,location:0,cost:[1,0,0]},{kind:"installed",id:1019,location:1,cost:[0,2,0]},{kind:"trashed",id:596}],targets:true},
  {mode:"agendaPoints",revealed:[589,15,596],results:[{kind:"installed",id:589,location:0,cost:[1,0,0]},{kind:"installed",id:15,location:1,cost:[0,0,1]},{kind:"trashed",id:596}],targets:true},
  {mode:"nonIce",revealed:[596,596,596],results:[{kind:"trashed",id:596},{kind:"trashed",id:596},{kind:"trashed",id:596}],targets:false},
  {mode:"uninstallable",revealed:[1019,596],results:[{kind:"trashed",id:1019},{kind:"trashed",id:596}],targets:false},
  {mode:"empty",revealed:[],results:[],targets:false},
];
function expectedRows(locale:Locale,card:(id:number)=>string,shown:number[],results:ActualResult[]){
  const text=language[locale];
  const reveal=[row("agendaPurge:count",text.count(shown.length)),...shown.map((id,i)=>row("agendaPurge:revealed:"+i,text.reveal(i+1,card(id)),[id]))];
  const result=results.flatMap((r,i)=>{
    if(r.kind==="trashed")return [row("agendaPurge:result:"+i,text.trash(card(r.id)),[r.id])];
    return [row("agendaPurge:result:"+i,r.kind==="installed"?text.installed(card(r.id),text.locations[r.location]!):text.interrupted(card(r.id),text.forts[r.location]!),[r.id]),
      ...(r.cost.some(n=>n>0)?[row("agendaPurge:cost:"+i,text.cost(...r.cost))]:[])];
  });
  return {reveal,result,review:row("agendaPurge:review",text.review,[],true),targets:row("agendaPurge:targets",text.targets,[],true),closed:row("agendaPurge:closed",text.closed)};
}

it.each(["de","en","fr"] as const)("agenda purge: ordered native lists and actual replay state (%s)",locale=>{
  const {cards,text,t,card,render}=ui(locale),source=card(428);
  for(const scenario of nativeCases){
    const fixture=agendaPurgeFixture(scenario.mode);
    const expected=expectedRows(locale,card,scenario.revealed,scenario.results);
    const {initial,states,scored}=fixture;
    expect(agendaPoints(scored,"corp")).toBe(agendaPoints(initial,"corp")+2);
    if(scenario.mode==="agendaPoints")expect(agendaPoints(fixture.final,"corp")).toBe(agendaPoints(initial,"corp")+1);
    // Actual score has no click cost; the automatic install/rez sequence
    // and compulsory review/target choices must not create one.
    expect(scored.corp.clicks).toBe(initial.corp.clicks);
    expect(states).toHaveLength(scenario.revealed.length?scenario.targets?3:2:1);
    for(const [i,state] of states.entries()){
      const replay=replayEvents(initial,state.eventLog.slice(initial.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      for(const side of sides){
        const events=project(state,initial,side);
        expect(events).toHaveLength(i+1);
        const plan=chronicleSequencePresentation(events,cards);
        expect(plan.diagnostics).toEqual([]);
        const groups=[...plan.resultLists.listsByAnchor.values()].flat();
        expect(groups).toHaveLength(1);
        const terminal=i===states.length-1, local=terminal?
          [...(!scenario.revealed.length?expected.reveal:[]),...expected.result,expected.closed]:
          i===0?[...expected.reveal,expected.review]:[expected.targets];
        const full=terminal?[...expected.reveal,...expected.result,expected.closed]:
          i===0?local:[...expected.reveal,...local];
        const item=formatChronicleResultList(groups[0]!,cards,t);
        expect(item.title).toBe(text.score(source));
        expect(item.resultLines).toEqual(full);
        expect(item.actionUse).toBeUndefined();
        const direct=formatChronicleEvent(events[i]!,side,{cardPresentationsById:cards,translate:t,actionUse:action(locale,9)});
        expect(direct.title).toBe(i===0?text.score(source):text.source(source));
        expect(direct.resultLines).toEqual(i===0?[...local,row("agendaPurge:local",text.points,[428])]:local);
        expect(direct.actionUse).toBeUndefined();
        for(const mode of modes){
          const html=render(events,side,mode);
          expect(markupElementTexts(html,"li",undefined,true)).toEqual(full.map(r=>r.text));
          expect(markupElementTexts(html,"strong",undefined,true)).toEqual([text.points,text.score(source)]);
          expect(badges(html)).toEqual([]);
          expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual([]);
          expect(render(project(replay.state,initial,side),side,mode)).toBe(html);
        }
        for(const event of events)for(const id of [fixture.source,...fixture.revealedIds,...(fixture.hidden?[fixture.hidden]:[])])
          expect(JSON.stringify(event.publicPayload.chronicleParts)).not.toContain(id);
      }
    }
  }
  // Same real native history, distinct scored agenda instances. The first
  // sequence completes; the second actual score with empty R&D is separate.
  const twice=agendaPurgeFixture("twoUses");
  expect(twice.secondSource).toBeDefined();expect(twice.secondSource).not.toBe(twice.source);
  expect(twice.final.corp.scoreArea).toContain(twice.source);expect(twice.final.corp.scoreArea).toContain(twice.secondSource);
  expect(agendaPoints(twice.final,"corp")).toBe(agendaPoints(twice.initial,"corp")+4);
  expect(twice.final.corp.clicks).toBe(twice.initial.corp.clicks);
  const twoReplay=replayEvents(twice.initial,twice.final.eventLog.slice(twice.initial.eventLog.length));
  expect(twoReplay.ok).toBe(true);expect(twoReplay.actualFinalStateHash).toBe(hashState(twice.final));
  expect(twice.initial.corp.servers.filter(s=>s.kind==="remote").map(s=>s.id)).toEqual(["r1","r2"]);
  expect(twice.states[2]!.corp.servers.find(s=>s.id==="r3")?.ice).toEqual([twice.revealedIds[1]]);
  const first=expectedRows(locale,card,[589,590,596],[
    {kind:"installed",id:589,location:0,cost:[1,0,0]},
    {kind:"installed",id:590,location:2,cost:[0,0,0]},
    {kind:"trashed",id:596},
  ]),second=expectedRows(locale,card,[],[]);
  const ordered=[[...first.reveal,...first.result,first.closed],[...second.reveal,second.closed]];
  for(const side of sides){
    const events=project(twice.final,twice.initial,side),plan=chronicleSequencePresentation(events,cards);
    expect(events).toHaveLength(4);
    expect(plan.diagnostics).toEqual([]);
    const groups=[...plan.resultLists.listsByAnchor.values()].flat();
    expect(groups).toHaveLength(2);
    expect(groups.map(g=>{const item=formatChronicleResultList(g,cards,t);return {title:item.title,rows:item.resultLines,actionUse:item.actionUse};}))
      .toEqual(ordered.map(rows=>({title:text.score(source),rows,actionUse:undefined})));
    for(const mode of modes){
      const html=render(events,side,mode);
      expect(markupElementTexts(html,"li",undefined,true)).toEqual([...ordered[1]!,...ordered[0]!].map(r=>r.text));
      expect(markupElementTexts(html,"strong",undefined,true)).toEqual([text.points,text.score(source),text.points,text.score(source)]);
      expect(badges(html)).toEqual([]);
      expect(render(project(twoReplay.state,twice.initial,side),side,mode)).toBe(html);
    }
  }
  // Controlled hidden-only twin: public facts must not expose the unshown card.
  const original=agendaPurgeFixture("mixed"),twin=agendaPurgeFixture("mixed",true);
  for(const side of sides)for(const mode of modes)
    expect(render(project(twin.final,twin.initial,side),side,mode)).toBe(render(project(original.final,original.initial,side),side,mode));
},20_000);

// Synthetic alterations of actual projected native events only; no claim
// that any malformed receipt could be generated by legal gameplay.
it.each(["de","en","fr"] as const)("agenda purge: exact negative, cut, delivery and independent effects (%s)",locale=>{
  const {cards,text,t,card,render}=ui(locale),source=card(428);
  const f=agendaPurgeFixture("mixed"),x=expectedRows(locale,card,[589,590,596],nativeCases[0]!.results);
  type Diag="invalid_part"|"invalid_receipt"|"duplicate_receipt"|"step_gap"|"missing_start";
  type D={event:PublicGameEvent,code:Diag};
  type L={title:string,rows:Row[],ordinal?:number};
  const description=(d:D)=>d.code==="step_gap"?text.gap(d.event.eventId):d.code==="missing_start"?text.missing(d.event.eventId):text.invalid(d.event.eventId);
  function structured(input:PublicGameEvent[],expected:L[],diags:D[]){
    const plan=chronicleSequencePresentation(input,cards);
    expect(plan.diagnostics).toEqual(diags.map(d=>({...publicEventIdentity(d.event),code:d.code})));
    expect([...plan.resultLists.listsByAnchor.values()].flat().map(g=>{
      const item=formatChronicleResultList(g,cards,t);
      return {title:item.title,rows:item.resultLines??[],actionUse:item.actionUse};
    })).toEqual(expected.map(l=>({title:l.title,rows:l.rows,actionUse:l.ordinal===undefined?undefined:action(locale,l.ordinal)})));
  }
  function panel(side:typeof sides[number],input:PublicGameEvent[],rows:string[],headings:string[],ordinals:number[],diags:D[],history?:"conflicting_delivery"|"ambiguous_history"){
    for(const mode of modes){
      const html=render(input,side,mode);
      expect(markupElementTexts(html,"li",undefined,true)).toEqual(rows);
      expect(markupElementTexts(html,"strong",undefined,true)).toEqual(headings);
      expect(badges(html)).toEqual(ordinals.map(text.badge));
      expect(markupAttributes(html,"p","data-chronicle-diagnostic")).toEqual(diags.map(d=>d.code));
      for(const d of diags)expect(markupElementTexts(html,"p",{name:"data-chronicle-diagnostic",value:d.code},true)).toEqual(diags.filter(x=>x.code===d.code).map(description));
      expect(markupAttributes(html,"article","data-chronicle-diagnostic")).toEqual([]);
      expect(markupAttributes(html,"li","data-chronicle-diagnostic")).toEqual([]);
      expect(markupAttributes(html,"p","data-chronicle-error")).toEqual(history?[history]:[]);
      if(history)expect(markupElementTexts(html,"p",{name:"data-chronicle-error",value:history},true)).toEqual([text.conflict]);
      expect(html).not.toContain("synthetic private raw id");
      expect(html).not.toContain("synthetic false title");
    }
  }
  const bad=(e:PublicGameEvent,changes:Partial<PublicGameEvent["publicPayload"]>)=>({...e,publicPayload:{...e.publicPayload,...changes}});
  for(const side of sides){
    const events=project(f.final,f.initial,side),[opening,targets,final]=events as [PublicGameEvent,PublicGameEvent,PublicGameEvent];
    expect(events).toHaveLength(3);
    const direct=(e:PublicGameEvent)=>formatChronicleEvent(e,side,{cardPresentationsById:cards,translate:t,actionUse:action(locale,9)});
    const finalPart=final.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="agendaPurge")!;
    expect(finalPart.receipt.kind).toBe("agendaPurge");
    if(finalPart.receipt.kind!=="agendaPurge"||finalPart.receipt.phase!=="resolved")throw Error("native_final_receipt_missing");
    const finalRows=[...x.result,x.closed],full=[...x.reveal,...finalRows];
    const aggregate=[row("agendaPurge:payment",text.cost(1,0,0))];
    const missing={...final,publicPayload:{...final.publicPayload}};
    delete missing.publicPayload.chronicleParts;
    delete missing.publicPayload.agendaPurgeChroniclePhase;
    const finalReceipt=finalPart.receipt;
    const firstResult=finalReceipt.results[0]!;
    if(firstResult.kind!=="installed")throw Error("actual first installed result required");
    const wrongLocation=(serverId:typeof firstResult.serverId,position:number)=>bad(final,{chronicleParts:[{
      ...finalPart,receipt:{...finalReceipt,results:[{...firstResult,serverId,position},...finalReceipt.results.slice(1)]}
    }]});
    const mutations:{e:PublicGameEvent,codes:Diag[]}[]=[
      {e:bad(final,{chronicleParts:[]}),codes:["invalid_part"]},
      {e:bad(final,{chronicleParts:[finalPart,finalPart]}),codes:["duplicate_receipt","invalid_receipt"]},
      ...[
        bad(final,{agendaPurgeChronicleSourceDefinitionId:429}),
        bad(final,{agendaPurgeChroniclePhase:"targetsOpened"}),
        bad(final,{sourceDefinitionId:429}),
        bad(final,{revealedCount:2}),
        bad(final,{publicRevealDefinitionIds:"590,589,596"}),
        bad(final,{installedIceDefinitionIds:"590,589"}),
        bad(final,{installedIceServerLabels:"HQ,Remote 1"}),wrongLocation("hq",firstResult.position),wrongLocation(firstResult.serverId,firstResult.position+1),
        bad(final,{agendaPurgeInstalledPositions:[{revealIndex:0,serverId:"hq",position:0},{revealIndex:1,serverId:"r1",position:0}]}),
        bad(final,{chronicleParts:[{...finalPart,receipt:{...finalReceipt,results:[{...firstResult,installCreditsPaid:2},...finalReceipt.results.slice(1)]}}]}),
        bad(final,{agendaPurgeTargetChoiceOpened:true}),bad(final,{pendingTrashCount:1}),bad(final,{revealedIceCount:1}),bad(final,{revealKind:"expose"}),
        bad(final,{trashedCount:0}),
        bad(final,{hiddenZoneAction:"agenda_purge_runner_review_completed"}),
        bad(final,{publicRevealTitles:"synthetic false title"}),
        bad(final,{revealedCardInstanceIds:"synthetic private raw id"}),
        bad(final,{chronicleParts:[{...finalPart,owner:"runner"}]}),
      ].map(e=>({e,codes:["invalid_receipt"] as Diag[]})),
      {e:missing,codes:["invalid_part"]},
    ];
    for(const {e,codes} of mutations){
      const diags=codes.map(code=>({event:e,code}));
      const d=direct(e);
      expect(d.title).toBe(text.invalid(e.eventId));expect(d.diagnostic).toBe("agenda-purge-invalid");
      expect(d.resultLines).toEqual(aggregate);expect(d.actionUse).toBeUndefined();
      structured([e],[],diags);
      panel(side,[e],aggregate.map(r=>r.text),[text.payment],[],diags);
    }
    const noAliasOpen={...opening,publicPayload:{...opening.publicPayload}};delete noAliasOpen.publicPayload.revealKind;
    const scoreNative=t("event.agendaScored",{subject:t(side==="corp"?"actor.you":"actor.corp"),card:source})+" "+text.points;
    for(const malformedOpening of [
      bad(opening,{agendaPurgeChronicleSourceDefinitionId:429}),bad(opening,{agendaPurgeRunnerReviewResolved:true}),
      bad(opening,{agendaPurgeTargetChoiceCount:1}),bad(opening,{pendingTrashCount:0}),bad(opening,{revealedIceCount:1}),
      bad(opening,{installedIceServerLabels:"HQ"}),bad(opening,{agendaPurgeInstalledPositions:[]}),
      bad(opening,{publicRevealKind:"expose"}),noAliasOpen,
    ]){
      const d=direct(malformedOpening);
      expect(d.title).toBe(text.invalid(malformedOpening.eventId));expect(d.diagnostic).toBe("agenda-purge-invalid");
      expect(d.resultLines??[]).toEqual([]);expect(d.actionUse).toBeUndefined();expect(d.description).toBe(scoreNative);
      structured([malformedOpening],[],[{event:malformedOpening,code:"invalid_receipt"}]);
      panel(side,[malformedOpening],[],[scoreNative],[],[{event:malformedOpening,code:"invalid_receipt"}]);
    }
    const noAliasTargets={...targets,publicPayload:{...targets.publicPayload}};delete noAliasTargets.publicPayload.revealKind;
    for(const malformedTargets of [
      bad(targets,{agendaPurgeChronicleSourceDefinitionId:429}),bad(targets,{agendaPurgeTargetChoiceResolved:true}),
      bad(targets,{agendaPurgeRunnerReviewOpened:true}),bad(targets,{agendaPurgeTargetChoiceCount:1}),
      bad(targets,{pendingTrashCount:0}),bad(targets,{agendaPurgePayment:{installCreditsPaid:1,rezAdditionalCreditsPaid:0,rezAgendaPointsPaid:0}}),
      bad(targets,{installedIceDefinitionIds:"589"}),noAliasTargets,
    ]){
      const dt=direct(malformedTargets);
      expect(dt.title).toBe(text.invalid(malformedTargets.eventId));expect(dt.diagnostic).toBe("agenda-purge-invalid");
      expect(dt.resultLines??[]).toEqual([]);expect(dt.actionUse).toBeUndefined();
      structured([malformedTargets],[],[{event:malformedTargets,code:"invalid_receipt"}]);
      panel(side,[malformedTargets],[],[],[],[{event:malformedTargets,code:"invalid_receipt"}]);
    }
    // Wrong aggregate and typed per-item costs are distinct; a corrupt
    // payment mirror cannot invent cost, unlike a valid independent fee
    // carried alongside unrelated malformed result fields.
    const wrongPayment=bad(final,{agendaPurgePayment:{installCreditsPaid:2,rezAdditionalCreditsPaid:0,rezAgendaPointsPaid:0}});
    expect(direct(wrongPayment).diagnostic).toBe("agenda-purge-invalid");
    expect(direct(wrongPayment).resultLines??[]).toEqual([]);
    structured([wrongPayment],[],[{event:wrongPayment,code:"invalid_receipt"}]);
    panel(side,[wrongPayment],[],[],[],[{event:wrongPayment,code:"invalid_receipt"}]);
    const missingFlat={...final,publicPayload:{...final.publicPayload}};
    delete missingFlat.publicPayload.effectDrivenAdditionalInstallCreditsPaid;
    expect(direct(missingFlat).diagnostic).toBe("agenda-purge-invalid");
    expect(direct(missingFlat).resultLines??[]).toEqual([]);
    structured([missingFlat],[],[{event:missingFlat,code:"invalid_receipt"}]);
    panel(side,[missingFlat],[],[],[],[{event:missingFlat,code:"invalid_receipt"}]);
    const conflictingNested=bad(final,{amounts:{...final.publicPayload.amounts,effectDrivenAdditionalInstallCreditsPaid:2}});
    expect(direct(conflictingNested).diagnostic).toBe("agenda-purge-invalid");
    expect(direct(conflictingNested).resultLines??[]).toEqual([]);
    structured([conflictingNested],[],[{event:conflictingNested,code:"invalid_receipt"}]);
    panel(side,[conflictingNested],[],[],[],[{event:conflictingNested,code:"invalid_receipt"}]);
    // Native cuts describe only the local actual outcomes without
    // reconstructing earlier revealed rows or a score/payment badge.
    for(const [event,rows] of [[targets,[x.targets]],[final,finalRows]] as const){
      const cut=direct(event);
      expect(cut.title).toBe(text.source(source));expect(cut.diagnostic).toBeUndefined();
      expect(cut.resultLines).toEqual(rows);expect(cut.actionUse).toBeUndefined();
      structured([event],[{title:text.source(source),rows:[...rows]}],[{event,code:"missing_start"}]);
      panel(side,[event],rows.map(r=>r.text),[text.source(source)],[],[{event,code:"missing_start"}]);
    }
    const gap:D[]=[{event:opening,code:"step_gap"}],openRows=[...x.reveal,x.review];
    structured([opening,final],[{title:text.score(source),rows:openRows},{title:text.source(source),rows:finalRows}],gap);
    panel(side,[opening,final],[...finalRows.map(r=>r.text),...openRows.map(r=>r.text)],[text.source(source),text.points,text.score(source)],[],gap);
    const missingFinal=bad(final,{chronicleParts:[]}),prefixRows=[...x.reveal,x.targets];
    structured([opening,targets,missingFinal],[{title:text.score(source),rows:prefixRows}],[{event:missingFinal,code:"invalid_part"}]);
    panel(side,[opening,targets,missingFinal],[...aggregate.map(r=>r.text),...prefixRows.map(r=>r.text)],[text.payment,text.points,text.score(source)],[],[{event:missingFinal,code:"invalid_part"}]);
    const fullPlan=[{title:text.score(source),rows:full}];
    structured(events,fullPlan,[]);
    panel(side,events,full.map(r=>r.text),[text.points,text.score(source)],[],[]);
    const repeated=chronicleDeliveries([...events,final]);
    expect("events" in repeated?repeated.events:undefined).toEqual(events);
    panel(side,[...events,final],full.map(r=>r.text),[text.points,text.score(source)],[],[]);
    const conflict=bad(final,{agendaPurgeChroniclePhase:"targetsOpened"});
    expect(chronicleDeliveries([...events,conflict]).diagnostic).toEqual({...publicEventIdentity(conflict),code:"conflicting_delivery"});
    panel(side,[...events,conflict],[],[],[],[],"conflicting_delivery");
    const ambiguous={...final,historyRevision:(final.historyRevision??0)+1};
    expect(chronicleDeliveries([...events,ambiguous]).diagnostic).toEqual({...publicEventIdentity(ambiguous),code:"ambiguous_history"});
    panel(side,[...events,ambiguous],[],[],[],[],"ambiguous_history");
    const revised=events.map((event,i)=>i===0?event:{...event,historyRevision:1});
    structured(revised,fullPlan,[]);
    panel(side,revised,full.map(r=>r.text),[text.points,text.score(source)],[],[]);
    // Repeated independent typed effects + an explicitly synthetic local
    // action marker must survive malformed primary, no inherited marker.
    const corruptPaid=bad(final,{chronicleParts:[],actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2,
      resolvedEffects:[
        {effectId:0,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
        {effectId:1,kind:"add_hosted_credits",side:"runner",visibility:"public",sourceDefinitionId:223,amount:3,reason:"synthetic independent"},
      ]});
    const independent=text.hosted(card(223));
    const dp=direct(corruptPaid);
    expect(dp.title).toBe(text.invalid(corruptPaid.eventId));expect(dp.diagnostic).toBe("agenda-purge-invalid");
    expect(dp.actionUse).toEqual(action(locale,2));expect(dp.resultLines).toEqual(aggregate);
    const checkEffects=(input:PublicGameEvent[],event:PublicGameEvent,eventItemSuppressed:boolean)=>{
      const present=chronicleSequencePresentation(input,cards).present(event);
      expect(present.publicPayload.resolvedEffects).toEqual(corruptPaid.publicPayload.resolvedEffects);
      expect(formatChronicleEffectItems(present,side,cards,t,{eventItemSuppressed,omitTurnActorPrefix:true}).map(item=>({
        id:item.id,title:item.title,cardDefinitionId:item.cardDefinitionId,actionUse:item.actionUse,rows:item.resultLines??[],diagnostic:item.diagnostic,
      }))).toEqual([0,1].map(effectId=>({id:event.eventId+":effect:"+effectId,title:independent,cardDefinitionId:223,actionUse:undefined,rows:[],diagnostic:undefined})));
    };
    checkEffects([corruptPaid],corruptPaid,false);
    structured([corruptPaid],[],[{event:corruptPaid,code:"invalid_part"}]);
    panel(side,[corruptPaid],aggregate.map(r=>r.text),[independent,independent,t("event.choiceResolved",{subject:t(side==="corp"?"actor.you":"actor.corp")})],[2],[{event:corruptPaid,code:"invalid_part"}]);
    const validPaid=bad(final,{resolvedEffects:corruptPaid.publicPayload.resolvedEffects!});
    structured([opening,targets,validPaid],fullPlan,[]);
    checkEffects([opening,targets,validPaid],validPaid,true);
    panel(side,[opening,targets,validPaid],full.map(r=>r.text),[independent,independent,text.points,text.score(source)],[],[]);
  }
},20_000);

it.each(["de","en","fr"] as const)("agenda purge: actual deferred score, prevention and install hook (%s)",locale=>{
  const {cards,text,t,card,render}=ui(locale),source=card(428);
  for(const name of ["pass","prevent","doom"] as const){
    const fixture=agendaPurgeDeferredFixture(name),{initial,scored,states,final,revealedIds}=fixture;
    expect(agendaPoints(scored,"corp")).toBe(agendaPoints(initial,"corp")+2);
    expect(scored.corp.clicks).toBe(initial.corp.clicks);
    const replay=replayEvents(initial,final.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(final));
    let nativeResults:ActualResult[]=nativeCases[0]!.results;
    if(name==="doom"){
      // Independently apply the actual native install-die rule (6 removes
      // one Doom marker and interrupts this installation). This is derived
      // from the native journal and physical outcome, not the public receipt.
      const targets=states[1]!,rolls=final.randomDrawRecords.slice(targets.randomDrawRecords.length).filter(r=>r.purpose[0]===RandomPurposeCode.VirusInstallDie&&r.purpose[1]===136);
      let remaining=30;
      nativeResults=([0,1] as const).map(i=>{
        const id=revealedIds[i]!,entries=rolls.filter(r=>r.purpose[3]===id);
        expect(entries).toHaveLength(remaining);
        const hits=entries.filter(r=>Math.floor(r.value*6)+1===6).length;remaining-=hits;
        if(hits)expect(final.corp.archives).toContain(id);
        else expect(final.cardInstances[id]!.rezzed).toBe(true);
        return {kind:hits?"installInterrupted":"installed",id:i===0?589:590,location:i,cost:[i===0?1:0,0,0]} as ActualResult;
      });
      nativeResults.push({kind:"trashed",id:596});
      expect(nativeResults.some(r=>r.kind==="installInterrupted")).toBe(true);
      expect(final.purgeableRunnerVirusCounters?.corp?.doom??0).toBe(remaining);
      expect(final.randomCounter-targets.randomCounter).toBe(rolls.length);
    }
    const x=expectedRows(locale,card,[589,590,596],nativeResults);
    for(const side of sides){
      const events=project(final,initial,side),plan=chronicleSequencePresentation(events,cards);
      const nativeScore=t("event.agendaScored",{subject:t(side==="corp"?"actor.you":"actor.corp"),card:source})+" "+text.points;
      expect(plan.diagnostics).toEqual([]);
      const lists=[...plan.resultLists.listsByAnchor.values()].flat();
      if(name==="prevent"){
        expect(events).toHaveLength(2);expect(lists).toEqual([]);
        expect(final.runner.credits).toBe(scored.runner.credits-6);
        expect(agendaPoints(final,"corp")).toBe(agendaPoints(scored,"corp"));
        expect(final.corp.rd.slice(0,3)).toEqual(revealedIds);
        const prevention=t("details.scoredBonusPrevented",{source:card(1293),agenda:source,amount:6});
        for(const mode of modes){
          const html=render(events,side,mode);
          expect(markupElementTexts(html,"li",undefined,true)).toEqual([]);
          expect(markupElementTexts(html,"strong",undefined,true)).toEqual([prevention,nativeScore]);
          expect(badges(html)).toEqual([]);
          expect(render(project(replay.state,initial,side),side,mode)).toBe(html);
        }
        continue;
      }
      expect(events).toHaveLength(name==="pass"?4:3);expect(lists).toHaveLength(1);
      const item=formatChronicleResultList(lists[0]!,cards,t),full=[...x.reveal,...x.result,x.closed];
      expect(item.title).toBe(name==="pass"?text.source(source):text.score(source));expect(item.resultLines).toEqual(full);
      expect(item.actionUse).toBeUndefined();
      // Actual deferred opening's source is indeed the original scored
      // agenda; no second score or inherited action marker is created.
      const direct=formatChronicleEvent(events[name==="pass"?1:0]!,side,{cardPresentationsById:cards,translate:t,actionUse:action(locale,9)});
      expect(direct.title).toBe(name==="pass"?text.source(source):text.score(source));
      expect(direct.resultLines).toEqual(name==="pass"?[...x.reveal,x.review]:[...x.reveal,x.review,row("agendaPurge:local",text.points,[428])]);
      expect(direct.actionUse).toBeUndefined();
      for(const [index,state] of states.entries()){
        const prefix=project(state,initial,side),prefixReplay=replayEvents(initial,state.eventLog.slice(initial.eventLog.length));
        expect(prefixReplay.ok).toBe(true);expect(prefixReplay.actualFinalStateHash).toBe(hashState(state));
        const stagePlan=chronicleSequencePresentation(prefix,cards);
        expect(stagePlan.diagnostics).toEqual([]);
        const groups=[...stagePlan.resultLists.listsByAnchor.values()].flat();
        expect(groups).toHaveLength(1);
        const stage=index===0?[...x.reveal,x.review]:index===1?[...x.reveal,x.targets]:full;
        const stageItem=formatChronicleResultList(groups[0]!,cards,t);
        expect(stageItem.title).toBe(name==="pass"?text.source(source):text.score(source));expect(stageItem.resultLines).toEqual(stage);
        expect(stageItem.actionUse).toBeUndefined();
        if(index>0){
          const local=formatChronicleEvent(prefix.at(-1)!,side,{cardPresentationsById:cards,translate:t,actionUse:action(locale,9)});
          expect(local.title).toBe(text.source(source));expect(local.resultLines).toEqual(index===1?[x.targets]:[...x.result,x.closed]);expect(local.actionUse).toBeUndefined();
        }
        for(const mode of modes){
          const html=render(prefix,side,mode);
          expect(markupElementTexts(html,"li",undefined,true)).toEqual(stage.map(r=>r.text));
          expect(markupElementTexts(html,"strong",undefined,true)).toEqual(name==="pass"?[text.source(source),nativeScore]:[text.points,text.score(source)]);
          expect(badges(html)).toEqual([]);
          expect(render(project(prefixReplay.state,initial,side),side,mode)).toBe(html);
        }
      }
    }
  }
},20_000);
