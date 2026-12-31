import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import type { PublicGameEvent } from "@netgrid/shared";
import { accessibleCreditText, markupAttributes, markupElementTexts } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { apply, applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  chooseBoxProgram,
  mysteryBoxPosition,
  mysteryBoxRevealPosition,
  preventBoxTrash,
} from "../../../packages/engine/src/test-fixtures/mystery-box";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import type { ChronicleResultLine, ChronicleTranslate } from "../features/chronicle/model/types";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders Box prevention, actual installation and source outcomes in %s from both views",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    for (const mode of [
      "joan",
      "return",
      "umbrella",
      "pass",
      "memory",
      "none",
      "backup",
    ] as const) {
      const f = mysteryBoxPosition(
        mode === "return" || mode === "pass"
          ? "joan"
          : mode === "memory"
            ? "umbrella"
            : mode,
        mode === "memory" ? 2 : 12,
      );
      let state = chooseBoxProgram(f.state, f.target);
      const snapshots = [state];
      if (mode === "pass") {
        for (
          let step = 0;
          step < 5 &&
          state.pendingChoice?.source.startsWith("v120.event_modification");
          step++
        ) {
          state = applyChoice(state, "runner", "pass");
          snapshots.push(state);
        }
      } else if (mode !== "none") {
        state = preventBoxTrash(
          state,
          f.guard!,
          f.box,
          mode === "return" ? 1 : 0,
        );
        snapshots.push(state);
        if (mode === "memory") {
          expect(state.pendingChoice?.source).toContain("hidden_search");
          const sacrifice = state.pendingChoice!.options.find(
            (o) => o.value === f.filler,
          )!;
          state = applyChoice(state, "runner", sacrifice.id);
          snapshots.push(state);
        }
      }
      // The selected native instance, not a similarly named program, installs.
      expect(state.runner.rig.programs).toContain(f.target);
      expect(state.runner.stack).not.toContain(f.target);
      if (mode === "pass" || mode === "none") {
        expect(state.runner.heap).toContain(f.box);
      } else if (mode === "backup") {
        expect(state.specialZones?.setAside).toContain(f.box);
        expect(state.cardInstances[f.box]?.hostedOn).toBe(f.guard);
      } else {
        expect(state.runner.rig.programs).toContain(f.box);
      }
      if (mode === "return") expect(state.runner.grip).toContain(f.guard);
      if (mode === "umbrella" || mode === "memory")
        expect(state.runner.heap).toContain(f.guard);
      if (mode === "memory") expect(state.runner.heap).toContain(f.filler);
      for (const observed of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(observed, side).publicEvents.slice(
            f.start,
          );
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(html);
          expect(text).toContain(presentations[255]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          expect(text).not.toContain(f.target);
          const final = observed === state;
          if (final) {
            expect(text).not.toMatch(
              /wählt der Runner ein Programm|Runner chooses a program|Runner choisit un programme|Selbsttrash|self-trash|auto-effacement/,
            );
            expect(text).toContain(presentations[223]!.title);
            if (mode === "backup")
              expect(text).toContain(presentations[343]!.title);
            if (mode !== "none" && mode !== "pass" && mode !== "backup") {
              expect(text).toContain(
                presentations[
                  mode === "umbrella" || mode === "memory" ? 398 : 250
                ]!.title,
              );
              expect(text).toContain(
                translate("resultList.stackRevealSourceRemains"),
              );
            }
            if (mode === "return")
              expect(text).toContain(
                translate("details.preventionSourceReturned", {
                  source: presentations[250]!.title,
                }),
              );
          }
        }
    }
  },
);

// Native action/replay and actual Runner/Corp/observer projection through the common list.
it.each(["de","en","fr"] as const)("renders the accepted Stack reveal result list and native facts across modes and actual views (%s)", locale=>{
  const presentations=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  for(const [mode,hasProgram,memoryLimit] of [["none",true,12],["none",false,12],["joan",true,12],["return",true,12],["pass",true,12],["umbrella",true,12],["umbrella",true,2],["backup",true,12]] as const){
    const protection=mode==="return"||mode==="pass"?"joan":mode;
    const f=mysteryBoxRevealPosition(protection,memoryLimit,hasProgram);
    let state=applyChoice(f.state,"corp","done");
    const snapshots=[f.state,state];
    if(hasProgram){
      state=chooseBoxProgram(state,f.target); snapshots.push(state);
      if(mode==="pass"){
        for(let step=0;step<5&&state.pendingChoice?.source.startsWith("v120.event_modification");step++){
          state=applyChoice(state,"runner","pass"); snapshots.push(state);
        }
      } else if(protection!=="none"){ state=preventBoxTrash(state,f.guard!,f.box,mode==="return"?1:0); snapshots.push(state); }
      if(state.pendingChoice?.source.startsWith("runner.program_install_memory")){
        state=applyChoice(state,"runner",state.pendingChoice.options.find(o=>o.value===f.filler)!.id); snapshots.push(state);
      }
    }
    const shownIds=f.runStarted.runner.stack.slice(0,5).map(id=>f.initial.cardInstances[id]!.definitionId);
    const card = (id: number) => presentations[id]!.title;
    const project = (observed: typeof state, side: "runner"|"corp"|"observer") =>
      (side==="observer"?observed.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(observed,side).publicEvents)
        .filter(e=>e.stateVersionAfter>=f.state.stateVersion);
    for(const observed of snapshots) {
      // The expectation comes from native choice state and actual installed
      // instances, not the receipt reader or the formatter being tested.
      const nativeChoice=observed.pendingChoice?.source;
      const installed=observed.runner.rig.programs.includes(f.target);
      const review=nativeChoice?.startsWith("p3_38.revealed_stack_program_install_corp_review");
      const offered=nativeChoice?.startsWith("p3_38.look_top_stack_show_to_corp_then_install_matching");
      const protectionPending=nativeChoice?.startsWith("v120.event_modification");
      const memoryPending=nativeChoice?.startsWith("runner.program_install_memory");
      const expected: ChronicleResultLine[] = [{
        key:"stackReveal:shown",text:t("resultList.stackRevealShown",{count:shownIds.length,cards:shownIds.map(card).join(", ")}),
        cardDefinitionIds:shownIds,
      }];
      const progress=(text:string,ids: typeof shownIds=[],pending=false): ChronicleResultLine =>
        ({key:"stackReveal:progress",text,cardDefinitionIds:ids,...(pending&&{pending:true as const})});
      if(review) expected.push(progress(t("resultList.stackRevealReview"),[],true));
      else if(offered) expected.push(progress(t("resultList.stackRevealChoose"),[],true));
      else if(protectionPending) expected.push(progress(t("resultList.stackRevealProtection",{card:card(223)}),[223],true));
      else if(memoryPending) expected.push(progress(t("resultList.stackRevealMemory",{card:card(223)}),[223],true));
      else {
        expect(nativeChoice).toBeUndefined();
        expect(installed).toBe(hasProgram);
        expected.push(installed ? progress(`${card(223)} ${t("details.searchInstalled",{credits:0})}`,[223]) :
          progress(t("resultList.stackRevealEmpty")));
        expected.push({key:"stackReveal:shuffle",text:t("details.searchShuffled"),cardDefinitionIds:[]});
        if(installed) {
          const stored=observed.specialZones?.setAside.includes(f.box);
          const trashed=observed.runner.heap.includes(f.box);
          expect(stored===true).toBe(mode==="backup");
          expect(trashed).toBe(mode==="none"||mode==="pass");
          if(!stored&&!trashed) expect(observed.runner.rig.programs).toContain(f.box);
          expected.push({key:"stackReveal:disposition",
            text:stored?t("resultList.stackRevealSourceBackup",{backup:card(343)}):
              t(trashed?"resultList.stackRevealSourceTrashed":"resultList.stackRevealSourceRemains"),
            cardDefinitionIds:stored?[343]:[]});
        }
      }
      const replay=replayEvents(f.initial,observed.eventLog.slice(f.start));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(observed));
      for(const side of ["runner","corp","observer"] as const){
      const events=project(observed,side);
      const replayedEvents=project(replay.state,side);
      expect(events.some(e=>e.publicPayload.chronicleParts?.some(p=>p.receipt.kind==="revealedStackInstall"))).toBe(true);
      const projected=chronicleSequencePresentation(events,presentations);
      expect(projected.diagnostics).toEqual([]);
      const lists=[...projected.resultLists.listsByAnchor.values()].flat()
        .filter(plan=>plan.steps[0]?.step.part.receipt.kind==="revealedStackInstall");
      expect(lists).toHaveLength(1);
      const item=formatChronicleResultList(lists[0]!,presentations,t);
      expect(item.actionUse).toBeUndefined();
      expect(item.resultLines).toEqual(expected);
      const listTitle=t("resultList.activated",{source:card(255)});
      const nativeEventIds:string[]=[];
      const nativeTitles:string[]=[];
      const cause=card(255);
      // Expected independent public receipts in chronological order. The
      // actual native actions determine whether a receipt exists, whereas
      // the expected wording and costs are fixed by the controlled fixture.
      for(const e of observed.eventLog.filter(e=>e.stateVersionAfter>=f.state.stateVersion).slice(2)){
        const p=e.publicPayload;
        const id=String(e.eventId);
        const titles:string[]=[];
        if(p.eventModificationWindowOpened===true)
          titles.push(t("details.trashPreventionOpened",{cause,targets:cause}));
        else if(p.eventModificationDecision==="pass") {
          if(p.eventModificationOutcome==="next_window_opened")
            titles.push(t("details.trashPreventionStageDeclined",{cause,targets:cause}));
          else titles.push(t("details.trashPreventionDeclined",{cause,targets:cause,count:t("details.unknown")}));
        }
        else if(p.eventModificationDecision==="select_targets") {
          if(mode==="joan"||mode==="return"||mode==="pass")
            titles.push(t("details.chooseTrashProtection",{subject:t(side==="runner"?"actor.you":"actor.runner"),source:card(250),target:cause,cause}));
          else titles.push(t("details.trashPreventionTargetChoice",{source:t("card.unknown"),targets:cause}));
        }
        if(p.eventModificationDecision==="apply" && p.eventModificationOutcome==="prevented") {
          const guard=card(mode==="umbrella"?398:250);
          titles.push(t("details.trashPreventionWithTargets",{source:guard,count:1,targets:cause}),
            t(mode==="return"?"details.preventionSourceReturned":"details.sourceTrashed",{source:guard}));
          if(mode==="return") titles.push(t("details.preventionCreditsPaid",{amount:1}));
        }
        if(p.installed===true && p.installedProgramDefinitionId===223) {
          if(memoryLimit===2) titles.push(t("details.muTrashed",{cards:card(250),count:1}));
          expect(p).toMatchObject({installedProgramDefinitionId:223,installCostPaid:0,shufflePerformed:true});
          titles.push(t("details.hostedRemaining",{amount:3}));
        }
        if(titles.length){
          nativeEventIds.push(id);
          nativeTitles.push(titles.join(" "));
        }
        if(p.installed===true && p.installedProgramDefinitionId===223) {
          expect(p.resolvedEffects).toContainEqual(expect.objectContaining({kind:"add_hosted_credits",amount:3,sourceDefinitionId:223}));
          nativeEventIds.push(`${id}:effect:0`);
          nativeTitles.push(t("details.hostedAdded",{amount:3,source:card(223)}));
        }
      }
      if(installed) {
        const terminal=events.at(-1)!;
        expect(terminal.publicPayload).toMatchObject({installedProgramDefinitionId:223,installCostPaid:0,shufflePerformed:true});
        expect(terminal.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({kind:"add_hosted_credits",amount:3,sourceDefinitionId:223}));
        expect(observed.cardInstances[f.target]!.definitionId).toBe(223);
        expect(observed.runner.stack).not.toContain(f.target);
        if(mode==="return") expect(observed.runner.grip).toContain(f.guard);
        if(mode==="joan"||mode==="umbrella") expect(observed.runner.heap).toContain(f.guard);
        if(memoryLimit===2) expect(observed.runner.heap).toContain(f.filler);
      }
      const expectedTitles=[...nativeTitles.reverse(),listTitle];
      const expectedIds=[...nativeEventIds.reverse(),item.id];
      for(const detailMode of ["simple","medium","full"] as const){
        const render=(input:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={input} side={side} cardDetailsById={{}} cardPresentationsById={presentations} displayMode="text-card" detailMode={detailMode} cardLanguage="en" onFocusCard={()=>{}} /></IntlProvider>);
        const actual=render(events);
        const visible=accessibleCreditText(actual);
        // Exact arrays reject extra primary entries and reordered or missing
        // receipts; no dependence on incidental markup/class names.
        expect(markupElementTexts(actual,"li",undefined,true)).toEqual(expected.map(row=>row.text));
        expect(markupAttributes(actual,"li","data-result-status")).toEqual(expected.map(row=>row.pending?"open":"result"));
        expect(markupElementTexts(actual,"strong",undefined,true)).toEqual(expectedTitles);
        expect(markupAttributes(actual,"div","data-read-key")).toEqual(expectedIds);
        expect(render(replayedEvents)).toBe(actual);
        expect(visible.split(listTitle).length-1).toBe(1);
        if(installed){
          expect(visible.split(t("details.hostedAdded",{amount:3,source:card(223)})).length-1).toBe(1);
          expect(visible.split(t("details.searchShuffled")).length-1).toBe(1);
          if(mode==="return"){
            expect(visible.split(t("details.preventionSourceReturned",{source:card(250)})).length-1).toBe(1);
            expect(visible.split(t("details.preventionCreditsPaid",{amount:1})).length-1).toBe(1);
          }
          if(mode==="umbrella"||mode==="joan")
            expect(visible.split(t("details.sourceTrashed",{source:card(mode==="umbrella"?398:250)})).length-1).toBe(1);
          if(memoryLimit===2) expect(visible.split(t("details.muTrashed",{cards:card(250),count:1})).length-1).toBe(1);
        }
        for(const id of f.runStarted.runner.stack.slice(5)) expect(visible).not.toContain(id);
        expect(visible).not.toContain(f.target);
        expect(visible).not.toContain(f.box);

      }
      }
    }
  }
}, 30_000);

// The source actions below are native. Removed/duplicated/wrong-step markers
// and the synthetic paid action are explicitly presentation counterprobes.
it.each(["de","en","fr"] as const)("keeps local native facts on cut, gap and rejected Stack reveal claims (%s)",locale=>{
  const presentations=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const f=mysteryBoxRevealPosition("umbrella",2,true);
  let state=chooseBoxProgram(applyChoice(f.state,"corp","done"),f.target);
  state=preventBoxTrash(state,f.guard!,f.box);
  const memory=state;
  state=applyChoice(state,"runner",state.pendingChoice!.options.find(o=>o.value===f.filler)!.id);
  for(const side of ["runner","corp","observer"] as const){
    const events=(side==="observer"?state.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(state,side).publicEvents).filter(e=>e.stateVersionAfter>=f.state.stateVersion);
    const opened=events[0]!,offered=events[1]!,end=events.at(-1)!;
    const show=(event:PublicGameEvent)=>formatChronicleEvent(event,side,{cardPresentationsById:presentations,translate:t});
    expect(show(offered).actor).toBe("corp");
    const noMarker=(event:PublicGameEvent):PublicGameEvent=>({...event,publicPayload:{...event.publicPayload,chronicleParts:(event.publicPayload.chronicleParts??[]).filter(part=>part.receipt.kind!=="revealedStackInstall")}});
    const duplicated:PublicGameEvent={...end,publicPayload:{...end.publicPayload,chronicleParts:[...end.publicPayload.chronicleParts!,...end.publicPayload.chronicleParts!.filter(part=>part.receipt.kind==="revealedStackInstall")]}};
    const badStep:PublicGameEvent={...end,publicPayload:{...end.publicPayload,chronicleParts:end.publicPayload.chronicleParts!.map(part=>part.receipt.kind==="revealedStackInstall"?{...part,step:part.step+1}:part)}};
    const render=(input:PublicGameEvent[],detailMode:"simple"|"medium"|"full")=>accessibleCreditText(renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={input} side={side} cardDetailsById={{}} cardPresentationsById={presentations} displayMode="text-card" detailMode={detailMode} cardLanguage="en" onFocusCard={()=>{}} /></IntlProvider>));
    const validLocal=show(end);
    expect(validLocal.resultLines?.some(row=>row.key==="stackReveal:shuffle")).toBe(true);
    const inherited={label:"9",title:"synthetic inherited ordinal",clicks:1,start:9,end:9};
    expect(formatChronicleEvent(end,side,{cardPresentationsById:presentations,translate:t,actionUse:inherited}).actionUse).toBeUndefined();
    const paid:PublicGameEvent={...noMarker(end),publicPayload:{...noMarker(end).publicPayload,actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2}};
    expect(show(paid).actionUse).toMatchObject({clicks:1,start:2,end:2});
    const conflicting:PublicGameEvent={...opened,type:"resolve_choice",publicPayload:{...opened.publicPayload,actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2}};
    expect(show(conflicting).diagnostic).toBe("revealed-stack-install-invalid");
    expect(show(conflicting).actionUse).toBeUndefined();
    const sameEffect=end.publicPayload.resolvedEffects!.find(effect=>effect.kind==="add_hosted_credits")!;
    const independent:PublicGameEvent={...noMarker(end),publicPayload:{...noMarker(end).publicPayload,resolvedEffects:[...end.publicPayload.resolvedEffects!,{...sameEffect,effectId:sameEffect.effectId+1}]}};
    const repeatedText=render([independent],"simple");
    expect(repeatedText.split(t("details.hostedAdded",{amount:3,source:presentations[223]!.title})).length-1).toBe(2);
    const badOwner:PublicGameEvent={...end,publicPayload:{...end.publicPayload,chronicleParts:end.publicPayload.chronicleParts!.map(part=>part.receipt.kind==="revealedStackInstall"?{...part,owner:"corp"}:part)}};
    const badFacts:PublicGameEvent={...end,publicPayload:{...end.publicPayload,programFound:false}};
    for(const broken of [noMarker(end),duplicated,badStep,badOwner,badFacts]){
      const input=[opened,offered,...events.slice(2,-1),broken];
      const projection=chronicleSequencePresentation(input,presentations);
      expect(projection.diagnostics.length).toBeGreaterThan(0);
      const boxLists=[...projection.resultLists.listsByAnchor.values()].flat().filter(plan=>plan.steps[0]?.step.part.receipt.kind==="revealedStackInstall");
      expect(boxLists.some(plan=>plan.anchor.eventId===opened.eventId)).toBe(true);
      expect(boxLists.some(plan=>plan.steps.some(step=>step.event.eventId===broken.eventId))).toBe(false);
      const local=show(broken);
      expect(local.diagnostic).toBe("revealed-stack-install-invalid");
      expect(local.description).toContain(t("details.muTrashed",{cards:presentations[250]!.title,count:1}));
      for(const mode of ["simple","medium","full"] as const){
        const text=render(input,mode);
        expect(text).toContain(t("details.muTrashed",{cards:presentations[250]!.title,count:1}));
        expect(text).toContain(t("details.hostedAdded",{amount:3,source:presentations[223]!.title}));
        expect(text).not.toContain(t("details.searchInstalled",{credits:0}));
      }
    }
    const repeated=render([...events,end],"simple");
    expect(repeated).toBe(render(events,"simple"));
    const revised:PublicGameEvent={...end,historyRevision:(end.historyRevision??0)+1};
    const revisedText=render([...events.slice(0,-1),revised],"simple");
    expect(revisedText.split(t("details.searchShuffled")).length-1).toBe(1);
    expect(revisedText.split(t("details.hostedAdded",{amount:3,source:presentations[223]!.title})).length-1).toBe(1);
    expect(render([...events,revised],"simple")).toContain(t("panel.historyConflict"));
    const cut=chronicleSequencePresentation([end],presentations);
    expect(cut.diagnostics.some(d=>d.code==="missing_start")).toBe(true);
    const gap=chronicleSequencePresentation([opened,end],presentations);
    expect(gap.diagnostics.some(d=>d.code==="step_gap")).toBe(true);
    expect([...gap.resultLists.listsByAnchor.values()].flat().filter(plan=>plan.steps[0]?.step.part.receipt.kind==="revealedStackInstall")).toHaveLength(2);
    const protection=events.find(e=>e.stateVersionAfter===memory.stateVersion)!;
    const invalidProtection=show(noMarker(protection));
    expect(invalidProtection.diagnostic).toBe("revealed-stack-install-invalid");
    expect(invalidProtection.description).toContain(presentations[398]!.title);
    expect(invalidProtection.description).toContain(t("details.sourceTrashed",{source:presentations[398]!.title}));
  }
});

it.each(["de","en","fr"] as const)("keeps two native Stack reveals by the same source in different runs separate (%s)",locale=>{
  const presentations=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
  const f=mysteryBoxPosition("joan");
  let state=chooseBoxProgram(f.state,f.target);
  const credits=state.runner.credits;
  state=preventBoxTrash(state,f.guard!,f.box,1);
  expect(state.runner.credits).toBe(credits-1);
  state=apply(state,"runner",a=>a.type==="access_card");
  state=apply(state,"runner",a=>a.type==="steal_agenda");
  expect(state.run).toBeUndefined();
  state=apply(state,"runner",a=>a.type==="start_run"&&a.payload?.serverId==="rd");
  state=apply(state,"runner",a=>a.type==="activated_card_ability"&&a.payload?.cardId===f.box);
  const replay=replayEvents(f.initial,state.eventLog.slice(f.start));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  for(const side of ["runner","corp","observer"] as const){
    const events=(side==="observer"?state.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(state,side).publicEvents).slice(f.start);
    const projection=chronicleSequencePresentation(events,presentations);
    expect(projection.diagnostics).toEqual([]);
    const plans=[...projection.resultLists.listsByAnchor.values()].flat().filter(plan=>plan.steps[0]?.step.part.receipt.kind==="revealedStackInstall");
    expect(plans).toHaveLength(2);
    expect(plans[0]!.steps.at(-1)!.step.part.status).toBe("completed");
    expect(plans[1]!.steps[0]!.step.part.step).toBe(0);
    expect(plans[1]!.steps[0]!.step.part.originStateVersion).not.toBe(plans[0]!.steps[0]!.step.part.originStateVersion);
    const rows=plans.map(plan=>formatChronicleResultList(plan,presentations,t).resultLines!);
    expect(rows[0]!.some(row=>row.key==="stackReveal:shuffle")).toBe(true);
    expect(rows[1]!.find(row=>row.key==="stackReveal:progress")?.pending).toBe(true);
    for(const mode of ["simple","medium","full"] as const){
      const text=accessibleCreditText(renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={presentations} displayMode="text-card" detailMode={mode} cardLanguage="en" onFocusCard={()=>{}} /></IntlProvider>));
      expect(text.split(t("resultList.activated",{source:presentations[255]!.title})).length-1).toBe(2);
      expect(text.split(t("details.preventionSourceReturned",{source:presentations[250]!.title})).length-1).toBe(1);
      expect(text.split(t("details.preventionCreditsPaid",{amount:1})).length-1).toBe(1);
      expect(text).toContain(t("resultList.stackRevealReview"));
    }
  }
});

function codexB4CounterRender(events: PublicGameEvent[], locale: keyof typeof messages) {
  const cards = Object.fromEntries(listPublicCardViews().map(card => [
    card.cardDefinitionId, { title: card.localizations?.[locale]?.title ?? card.title },
  ]));
  const html = renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <ChroniclePanel events={events} side="runner" cardDetailsById={{}}
        cardPresentationsById={cards} displayMode="text-card" detailMode="simple"
        cardLanguage={locale} onFocusCard={() => {}} />
    </IntlProvider>,
  );
  return { cards, html, text: accessibleCreditText(html) };
}

it.each(["de", "en", "fr"] as const)("Codex counterprobe: source appears once after native disposition (%s)", locale => {
  const f = mysteryBoxRevealPosition("none");
  const done = chooseBoxProgram(applyChoice(f.state, "corp", "done"), f.target);
  const events = getPlayerView(done, "runner").publicEvents.filter(event => event.stateVersionAfter >= f.state.stateVersion);
  // No second physical copy of the source is among the publicly shown cards.
  const shown=events[0]!.publicPayload.revealedCardDefinitionIds;
  expect(typeof shown).toBe("string");
  expect(String(shown).split(",")).not.toContain("255");
  const { cards, text } = codexB4CounterRender(events, locale);
  expect(text.split(cards[255]!.title).length - 1).toBe(1);
});

it.each(["de", "en", "fr"] as const)("Codex counterprobe: paid owned opening has one primary entry (%s)", locale => {
  const f = mysteryBoxRevealPosition("none");
  const events = structuredClone(getPlayerView(f.state, "runner").publicEvents.filter(event => event.stateVersionAfter >= f.state.stateVersion));
  // Controlled public combination only, not a played paid Mystery Box ability.
  Object.assign(events[0]!.publicPayload, { actionCostClicks: 1, turnActionOrdinalStart: 2, turnActionOrdinalEnd: 2 });
  const { cards, html, text } = codexB4CounterRender(events, locale);
  const plan = chronicleSequencePresentation(events, cards, locale);
  expect(plan.resultLists.claimsByEvent.get(events[0]!.eventId)?.ownsAction).toBe(true);
  const ownList=plan.resultLists.listsByAnchor.get(events[0]!.eventId);
  expect(ownList).toHaveLength(1);
  const t=createTranslator({locale,messages:messages[locale],namespace:"Chronicle"}) as unknown as ChronicleTranslate;
  expect(formatChronicleResultList(ownList![0]!,cards,t).actionUse).toMatchObject({clicks:1,start:2,end:2});
  const badges=markupElementTexts(html,"span",{name:"aria-label",value:t("actionUse.single",{start:2})});
  expect(badges).toHaveLength(1);
  expect(text.split(cards[255]!.title).length - 1).toBe(1);
  expect(html).not.toContain('data-read-key="'+events[0]!.eventId+'"');
});
