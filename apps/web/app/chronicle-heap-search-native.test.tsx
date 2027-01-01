import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { projectChronicleSequences, type PublicGameEvent } from "@netgrid/shared";
import { chooseHeapSearch, heapSearchFixture, HEAP_SEARCH_PILOTS, openHeapSearch } from "../../../packages/engine/src/test-fixtures/heap-search-fixture";
import { accessibleCreditText, markupAttributes, markupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { revealedSearchInstallStandaloneTitle, formatChronicleResultList } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de","en","fr"] as const)("renders public Heap search without Stack or shuffle, actual two source plays per pilot in %s",locale=>{
  const messages={de,en,fr}[locale];
  const titles=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as unknown as ChronicleTranslate;
  const stack=t("resultList.searchOpen"), shuffle=t("details.searchShuffled");
  for(const pilot of HEAP_SEARCH_PILOTS){
    const f=heapSearchFixture(pilot);
    const opened=openHeapSearch(f.state,f.first);
    const first=chooseHeapSearch(opened,f.one);
    const end=chooseHeapSearch(openHeapSearch(first,f.second),f.two);
    const paid=t("resultList.paid",{amount:pilot.price});
    const names=pilot.targets.map(id=>t("details.heapReturned",{target:titles[id]!.title}));
    for(const side of ["runner","corp","observer"] as const){
      const events=getPlayerView(end,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
      expect(events).toHaveLength(4);
      const plan=chronicleSequencePresentation(events,titles,locale);
      expect(plan.diagnostics).toEqual([]);
      const lists=[...plan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7);
      expect(lists.map(l=>l.steps.map(s=>s.step.part.step))).toEqual([[0,1],[0,1]]);
      const results=lists.map(l=>formatChronicleResultList(l,titles,t));
      for (const [i,list] of lists.entries()) {
        const start=events[i*2]!;
        const pending=t("resultList.heapSearchOpen");
        const heading=t("resultList.played",{source:titles[pilot.definition]!.title});
        const key=`${start.historyRevision??0}:${start.eventId}:search-cost`;
        expect(revealedSearchInstallStandaloneTitle(start,titles,t)).toBe([heading,paid,pending].join(" "));
        expect(formatChronicleResultList({...list,steps:[list.steps[0]!] },titles,t).resultLines).toEqual([
          {key,text:paid,cardDefinitionIds:[]},{key:"search:progress",text:pending,cardDefinitionIds:[],pending:true}]);
        expect(results[i]!.resultLines!.map(line=>line.key)).toEqual([key,"search:found"]);
      }
      const badges=results.map(r=>r.actionUse!.title);
      expect(new Set(badges).size).toBe(2);
      for(const [i,result] of results.entries()){
        expect(result.title).toBe(t("resultList.played",{source:titles[pilot.definition]!.title}));
        expect(result.resultLines!.filter(l=>l.text===paid)).toHaveLength(1);
        const found=result.resultLines!.filter(l=>l.text===names[i]);
        expect(found).toHaveLength(1);
        expect(found[0]!.cardDefinitionIds).toEqual([pilot.targets[i]]);
        expect(result.resultLines!.some(l=>l.text.includes(shuffle)||l.text.includes(stack))).toBe(false);
      }
      const augmented=structuredClone(events);
      const terminal=augmented.at(-1)!;
      const effects=terminal.publicPayload.resolvedEffects??[];
      // Controlled synthetic independent public effect, not a recorded game event.
      const extra={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:pilot.definition,reason:"card_effect"};
      terminal.publicPayload.resolvedEffects=[...effects,extra];
      for(const mode of ["simple","medium","full"] as const){
        const render=(data:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
        const html=render(augmented);
        for(const name of names)expect(markupText(html).split(name).length-1).toBe(1);
        expect(markupText(html)).not.toContain(shuffle);
        expect(markupText(html)).not.toContain(stack);
        expect(accessibleCreditText(html).split(paid).length-1).toBe(2);
        for(const badge of badges)expect(markupAttributes(html,"span","aria-label").filter(label=>label===badge)).toHaveLength(1);
        for(const id of [f.one,f.two,f.first,f.second])expect(html).not.toContain(id);
        expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
        const clipped=render(augmented.slice(1));
        for(const name of names)expect(markupText(clipped).split(name).length-1).toBe(1);
        expect(markupText(clipped)).not.toContain(shuffle);
        expect(markupText(clipped)).not.toContain(stack);
        expect(accessibleCreditText(clipped).split(paid).length-1).toBe(1);
        expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[0])).toHaveLength(0);
        expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[1])).toHaveLength(1);
        expect(markupAttributes(clipped,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
        const opening=render(events.slice(0,1));
        expect(markupText(opening)).toContain(t("resultList.heapSearchOpen"));
        expect(markupText(opening)).not.toContain(stack);
      }
    }
  }
});

it.each(["de","en","fr"] as const)("rejects public Heap receipt conflicts and renders accepted revision in %s",locale=>{
  const messages={de,en,fr}[locale];
  const titles=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as unknown as ChronicleTranslate;
  for(const pilot of HEAP_SEARCH_PILOTS){
    const f=heapSearchFixture(pilot);
    const end=chooseHeapSearch(openHeapSearch(f.state,f.first),f.one);
    const name=t("details.heapReturned",{target:titles[pilot.targets[0]]!.title});
    for(const side of ["runner","corp","observer"] as const){
      const events=getPlayerView(end,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
      for(const kind of ["duplicate","competing","origin","amount","phase","zone","shuffle","gap","revision"] as const){
        // Controlled synthetic changes to public events or revision metadata.
        const data=structuredClone(events),terminal=data[1]!,parts=terminal.publicPayload.chronicleParts!;
        const search=parts.find(p=>p.receipt.kind==="revealedSearchInstall")!;
        if(kind==="duplicate")parts.push(structuredClone(search));
        if(kind==="competing")parts.push({...structuredClone(search),originStateVersion:search.originStateVersion-1});
        if(kind==="origin")search.sourceDefinitionId=pilot.definition===299?301:299;
        if(kind==="amount")terminal.publicPayload.movedCardCount=0;
        if(kind==="phase")search.receipt={kind:"revealedSearchInstall",phase:"empty",foundDefinitionIds:[]};
        if(kind==="zone")terminal.publicPayload.searchedZone="runner_stack";
        if(kind==="shuffle")terminal.publicPayload.shufflePerformed=true;
        if(kind==="gap"){terminal.stateVersionBefore++;terminal.stateVersionAfter++;terminal.eventId++;}
        if(kind==="revision")terminal.historyRevision=(data[0]!.historyRevision??0)+1;
        const effects=terminal.publicPayload.resolvedEffects??[];
        const extra={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:pilot.definition,reason:"card_effect"};
        terminal.publicPayload.resolvedEffects=[...effects,extra];
        const projection=projectChronicleSequences(data);
        const continuous=projection.sequences.filter(s=>s.condition==="continuous"&&s.steps[0]?.part.receipt.kind==="revealedSearchInstall");
        if(kind==="revision"){
          expect(projection.diagnostics).toEqual([]);
          expect(continuous).toHaveLength(1);
          expect(continuous[0]!.steps.at(-1)!.event.historyRevision).toBe(terminal.historyRevision);
        }else{
          expect(continuous).toHaveLength(0);
          if(kind!=="gap")expect(projection.diagnostics.length).toBeGreaterThan(0);
        }
        for(const mode of ["simple","medium","full"] as const){
          const html=renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
          expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
          expect(markupText(html)).not.toContain(t("details.searchShuffled"));
          if(kind==="revision")expect(markupText(html).split(name).length-1).toBe(1);
        }
      }
    }
  }
});
