import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { projectChronicleSequences, type PublicGameEvent } from "@netgrid/shared";
import { chooseMantisSearch, mantisSearchFixture, MANTIS_SEARCH, openMantisSearch } from "../../../packages/engine/src/test-fixtures/private-stack-search-fixture";
import { accessibleCreditText, markupAttributes, markupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de","en","fr"] as const)("renders two actual paid private Mantis searches with count-only public facts in %s", locale => {
  const messages={de,en,fr}[locale];
  const titles=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as unknown as ChronicleTranslate;
  const f=mantisSearchFixture();
  const first=chooseMantisSearch(openMantisSearch(f.state,f.first),f.one);
  const end=chooseMantisSearch(openMantisSearch(first,f.second),f.two);
  const count=t("details.searchPrivate",{count:1});
  const shuffle=t("details.searchShuffled");
  const paid=t("resultList.paid",{amount:3});
  const excluded=[f.state.cardInstances[f.one]!.definitionId,f.state.cardInstances[f.two]!.definitionId];
  for (const side of ["runner","corp","observer"] as const) {
    const events=getPlayerView(end,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    expect(events).toHaveLength(4);
    const plan=chronicleSequencePresentation(events,titles,locale);
    expect(plan.diagnostics).toEqual([]);
    const lists=[...plan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7);
    expect(lists.map(l=>l.steps.map(s=>s.step.part.step))).toEqual([[0,1],[0,1]]);
    const results=lists.map(l=>formatChronicleResultList(l,titles,t));
    const badges=results.map(r=>r.actionUse!.title);
    expect(new Set(badges).size).toBe(2);
    for(const result of results) {
      expect(result.title).toBe(t("resultList.played",{source:titles[MANTIS_SEARCH]!.title}));
      expect(result.resultLines!.filter(l=>l.text===paid)).toHaveLength(1);
      expect(result.resultLines!.filter(l=>l.text.includes(count)&&l.text.includes(shuffle))).toHaveLength(1);
      expect(result.resultLines!.flatMap(l=>l.cardDefinitionIds).some(id=>excluded.includes(id))).toBe(false);
    }
    const augmented=structuredClone(events);
    const terminal=augmented.at(-1)!;
    const effects=terminal.publicPayload.resolvedEffects??[];
    // Controlled synthetic independent public effect; not a recorded game event.
    const extra={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:MANTIS_SEARCH,reason:"card_effect"};
    terminal.publicPayload.resolvedEffects=[...effects,extra];
    for(const mode of ["simple","medium","full"] as const) {
      const render=(data:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
      const html=render(augmented);
      expect(markupText(html).split(count).length-1).toBe(2);
      expect(markupText(html).split(shuffle).length-1).toBe(2);
      expect(accessibleCreditText(html).split(paid).length-1).toBe(2);
      for(const badge of badges) expect(markupAttributes(html,"span","aria-label").filter(label=>label===badge)).toHaveLength(1);
      for(const id of excluded) expect(markupText(html)).not.toContain(titles[id]!.title);
      for(const id of [f.one,f.two]) expect(html).not.toContain(id);
      expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
      const clipped=render(augmented.slice(1));
      expect(markupText(clipped).split(count).length-1).toBe(2);
      expect(markupText(clipped).split(shuffle).length-1).toBe(2);
      expect(accessibleCreditText(clipped).split(paid).length-1).toBe(1);
      expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[0])).toHaveLength(0);
      expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[1])).toHaveLength(1);
      expect(markupAttributes(clipped,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
      for(const id of excluded) expect(markupText(clipped)).not.toContain(titles[id]!.title);
      for(const id of [f.one,f.two]) expect(clipped).not.toContain(id);
    }
  }
});

it.each(["de","en","fr"] as const)("keeps private count-only receipt conflicts and accepted revision separate in %s",locale=>{
  const messages={de,en,fr}[locale];
  const titles=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const t=createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as unknown as ChronicleTranslate;
  const f=mantisSearchFixture();
  const end=chooseMantisSearch(openMantisSearch(f.state,f.first),f.one);
  const count=t("details.searchPrivate",{count:1});
  const shuffle=t("details.searchShuffled");
  const paid=t("resultList.paid",{amount:3});
  for(const side of ["runner","corp","observer"] as const) {
    const events=getPlayerView(end,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    const variants=["duplicate","competing","origin","amount","phase","visibility","gap"] as const;
    for(const kind of [...variants,"revision"] as const) {
      // Controlled public-event changes, not actual recorded game events.
      const data=structuredClone(events);
      const terminal=data[1]!;
      const parts=terminal.publicPayload.chronicleParts!;
      const search=parts.find(p=>p.receipt.kind==="revealedSearchInstall")!;
      const opening=data[0]!.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="revealedSearchInstall")!;
      if(kind==="duplicate") parts.push(structuredClone(search));
      if(kind==="competing") parts.push({...structuredClone(search),originStateVersion:search.originStateVersion-1});
      if(kind==="origin") search.sourceDefinitionId=389;
      if(kind==="amount") terminal.publicPayload.movedCardCount=0;
      if(kind==="phase") search.receipt={kind:"revealedSearchInstall",phase:"empty",foundDefinitionIds:[]};
      if(kind==="visibility") opening.receipt={kind:"revealedSearchInstall",phase:"opened",searchOnly:true};
      if(kind==="gap") { terminal.stateVersionBefore++; terminal.stateVersionAfter++; terminal.eventId++; }
      if(kind==="revision") terminal.historyRevision=(data[0]!.historyRevision??0)+1;
      const effects=terminal.publicPayload.resolvedEffects??[];
      const extra={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:MANTIS_SEARCH,reason:"card_effect"};
      terminal.publicPayload.resolvedEffects=[...effects,extra];
      const projection=projectChronicleSequences(data);
      const plan=chronicleSequencePresentation(data,titles,locale);
      const continuous=projection.sequences.filter(s=>s.condition==="continuous"&&s.steps[0]?.part.receipt.kind==="revealedSearchInstall");
      if(kind==="revision") {
        expect(projection.diagnostics).toEqual([]);
        expect(continuous).toHaveLength(1);
        expect(continuous[0]!.steps.at(-1)!.event.historyRevision).toBe(terminal.historyRevision);
      } else {
        expect(continuous).toHaveLength(0);
        const lists=[...plan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7&&p.steps.length>1);
        expect(lists).toHaveLength(0);
        if(kind!=="gap") expect(plan.diagnostics.length).toBeGreaterThan(0);
      }
      for(const mode of ["simple","medium","full"] as const) {
        const html=renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
        expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
        if(kind==="revision") {
          expect(markupText(html).split(count).length-1).toBe(1);
          expect(markupText(html).split(shuffle).length-1).toBe(1);
          expect(accessibleCreditText(html).split(paid).length-1).toBe(1);
        }
      }
    }
  }
});
