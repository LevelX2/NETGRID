import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply, applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gripTrashSearchFixture } from "../../../packages/engine/src/test-fixtures/grip-trash-search";
import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { fixture as catalogFixture, play as playCatalog, choose as chooseCatalog } from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { revealedSearchInstallStandaloneTitle, formatChronicleResultList, withoutRevealedSearchInstallPrimary } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([[2,3], [2,1], [0,3], [2,0]])("renders actual grip trash %i and private search capacity %i through the generic list", (gripCount, stackCount)=>{
  const f=gripTrashSearchFixture(gripCount,stackCount);
  const opened=apply(f.state,"runner",a=>a.type==="play_event"&&a.source===f.source);
  const count=Math.min(gripCount,stackCount);
  const done=count?applyChoices(opened,"runner",f.selected.map(id=>"card_"+id)):opened;
  for(const id of f.trashed){expect(opened.runner.heap).toContain(id);expect(opened.runner.grip).not.toContain(id);}
  for(const id of f.selected)expect(done.runner.grip).toContain(id);
  expect(opened.runner.credits).toBe(f.state.runner.credits-7);
  for(const side of ["runner","corp","observer"] as const){
    const view=getPlayerView(done,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{});
    const events=view.publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    for(const [locale,messages]of [["de",de],["en",en],["fr",fr]] as const){
      const cards=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
      const t=createTranslator({locale,messages,namespace:"Chronicle",onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
      const presentation=chronicleSequencePresentation(events,cards,locale);
      expect(presentation.diagnostics).toEqual([]);
      const lists=[...presentation.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7);
      expect(lists).toHaveLength(1);
      expect(lists[0]!.steps.map(s=>s.step.part.step)).toEqual(count?[0,1]:[0]);
      const result=formatChronicleResultList(lists[0]!,cards,t);
      const title=t("resultList.played",{source:cards[38]!.title});
      expect(result.title).toBe(title);
      const paid=t("resultList.paid",{amount:7}),trash=t("resultList.gripTrashed",{count:gripCount});
      const found=t("details.searchPrivate",{count}),shuffle=t("details.searchShuffled");
      expect(result.resultLines).toHaveLength(3);
      if(count){
        const start=events[0]!,prefix=`${start.historyRevision??0}:${start.eventId}`,pending=t("resultList.searchOpen");
        expect(revealedSearchInstallStandaloneTitle(start,cards,t)).toBe([title,paid,trash,pending].join(" "));
        expect(formatChronicleResultList({...lists[0]!,steps:[lists[0]!.steps[0]!] },cards,t).resultLines).toEqual([
          {key:`${prefix}:search-cost`,text:paid,cardDefinitionIds:[]},
          {key:`${prefix}:search-grip-trash`,text:trash,cardDefinitionIds:[]},
          {key:"search:progress",text:pending,cardDefinitionIds:[],pending:true}]);
        expect(result.resultLines!.map(line=>line.key)).toEqual([`${prefix}:search-cost`,`${prefix}:search-grip-trash`,"search:found"]);
      }
      for(const token of [paid,trash,found,shuffle])
        expect(result.resultLines!.filter(line=>line.text.includes(token))).toHaveLength(1);
      expect(result.resultLines!.flatMap(line=>line.cardDefinitionIds??[])).toEqual([]);
      for(const mode of ["simple","medium","full"] as const){
        const render=(input:typeof events)=>renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel events={input} side={side} cardDetailsById={{}} cardPresentationsById={cards}
              displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}}/>
          </IntlProvider>);
        const html=render(events),text=accessibleCreditText(html);
        for(const token of [title,paid,trash,found,shuffle])expect(text.split(token)).toHaveLength(2);
        for(const id of [48,42,43])expect(text).not.toContain(cards[id]!.title);
        expect(text).not.toContain(t("resultList.searchOpen"));
        expect(markupAttributes(html,"span","aria-label").filter(label=>label===result.actionUse!.title)).toHaveLength(1);
        if(count){
          const opening=accessibleCreditText(render(events.slice(0,1)));
          expect(opening).toContain(t("resultList.searchOpen"));
          for(const token of [title,paid,trash])expect(opening.split(token)).toHaveLength(2);
          expect(opening).not.toContain(shuffle);
          const clipped=accessibleCreditText(render(events.slice(-1)));
          for(const token of [found,shuffle])expect(clipped.split(token)).toHaveLength(2);
          for(const token of [paid,trash,title])expect(clipped).not.toContain(token);
          expect(clipped).toContain(t("resultList.source",{source:cards[38]!.title}));
        }
      }
    }
  }
});

it("keeps a contradictory native private search completion visible as a diagnostic",()=>{
  const f=gripTrashSearchFixture();
  const opened=apply(f.state,"runner",a=>a.type==="play_event"&&a.source===f.source);
  const done=applyChoices(opened,"runner",f.selected.map(id=>"card_"+id));
  const events=structuredClone(getPlayerView(done,"corp").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion));
  const last=events.at(-1)!;
  last.publicPayload.selectedCount=last.publicPayload.movedCardCount=1;
  last.publicPayload.chronicleParts![0]!.receipt={kind:"revealedSearchInstall",phase:"searched",searchVisibility:"private",foundCount:1};
  const cards=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.title}]));
  expect(chronicleSequencePresentation(events,cards,"en").diagnostics.length).toBeGreaterThan(0);
  const html=renderToStaticMarkup(<IntlProvider locale="en" messages={en} timeZone="UTC">
    <ChroniclePanel events={events} side="corp" cardDetailsById={{}} cardPresentationsById={cards}
      displayMode="text-card" detailMode="full" cardLanguage="en" onFocusCard={()=>{}}/>
  </IntlProvider>);
  const t=createTranslator({locale:"en",messages:en,namespace:"Chronicle"});
  expect(accessibleCreditText(html)).toContain(t("panel.sequenceInvalid",{eventId:last.eventId}));
});

it("preserves independent shuffle facts on later install continuations and invalid local claims (controlled native payload)",()=>{
  const input=catalogFixture(5);
  const offered=chooseCatalog(playCatalog(input),["card_found"]);
  const declined=chooseCatalog(offered,[]);
  const event=structuredClone(getPlayerView(declined,"corp").publicEvents.at(-1)!);
  const part=event.publicPayload.chronicleParts!.find(p=>p.startId===7)!;
  expect(part.step).toBeGreaterThan(1);
  event.publicPayload.shuffled=true;
  event.publicPayload.targets={...event.publicPayload.targets,shuffled:true};
  const preserved=withoutRevealedSearchInstallPrimary(event);
  expect(preserved.publicPayload.shuffled).toBe(true);
  expect(preserved.publicPayload.targets?.shuffled).toBe(true);
  expect(preserved.publicPayload.resolvedEffects).toEqual(event.publicPayload.resolvedEffects);

  const f=gripTrashSearchFixture(0,3);
  const done=apply(f.state,"runner",a=>a.type==="play_event"&&a.source===f.source);
  const direct=structuredClone(getPlayerView(done,"corp").publicEvents.at(-1)!);
  expect(withoutRevealedSearchInstallPrimary(direct).publicPayload.shuffled).toBeUndefined();
  // Controlled display copies on native valid zero find and false opening:
  // only equal mirrors of explained, present flat facts may be removed.
  expect(direct.publicPayload.movedCardCount).toBe(0);
  for (const [native, key, value, different] of [
    [direct, "movedCardCount", 0, 1],
    [getPlayerView(playCatalog(catalogFixture(5)), "corp").publicEvents.at(-1)!, "shufflePerformed", false, true],
  ] as const) {
    expect(native.publicPayload[key]).toBe(value);
    const copy = structuredClone(native);
    copy.publicPayload.targets = {...copy.publicPayload.targets, [key]:value};
    const differentAmount = typeof different === "number" ? different : 0;
    copy.publicPayload.amounts = {...copy.publicPayload.amounts, [key]:differentAmount};
    const before = structuredClone(copy);
    const stripped = withoutRevealedSearchInstallPrimary(copy).publicPayload;
    expect(stripped[key]).toBeUndefined();
    expect(stripped.targets?.[key]).toBeUndefined();
    expect(stripped.amounts?.[key]).toBe(differentAmount);
    expect(copy).toEqual(before);
    copy.publicPayload.targets![key] = different;
    if (typeof value === "number") copy.publicPayload.amounts![key] = value;
    const swapped = withoutRevealedSearchInstallPrimary(copy).publicPayload;
    expect(swapped.targets?.[key]).toBe(different);
    expect(swapped.amounts?.[key]).toBe(typeof value === "number" ? undefined : differentAmount);
    // An absent flat (and therefore invalid local receipt) must not
    // authorize consumption of a remaining nested copy.
    copy.publicPayload.targets![key] = value;
    delete copy.publicPayload[key];
    expect(withoutRevealedSearchInstallPrimary(copy).publicPayload.targets?.[key]).toBe(value);
  }
  const missing = structuredClone(direct);
  delete missing.publicPayload.revealedCount;
  missing.publicPayload.targets = {...missing.publicPayload.targets,revealedCount:0};
  expect(withoutRevealedSearchInstallPrimary(missing).publicPayload.targets?.revealedCount).toBe(0);
  const invalidMirrors = structuredClone(direct);
  invalidMirrors.publicPayload.targets = {...invalidMirrors.publicPayload.targets,movedCardCount:0};
  invalidMirrors.publicPayload.chronicleParts![0]!.sourceDefinitionId=43;
  const kept = withoutRevealedSearchInstallPrimary(invalidMirrors).publicPayload;
  expect(kept.movedCardCount).toBeUndefined();
  expect(kept.targets?.movedCardCount).toBe(0);

  // Controlled damaged public claim must not authorize consuming an unrelated fact.
  direct.publicPayload.chronicleParts![0]!.sourceDefinitionId=43;
  expect(withoutRevealedSearchInstallPrimary(direct).publicPayload.shuffled).toBe(true);
});

it("retains an independent public effect alongside the direct search result list (controlled native payload)",()=>{
  const f=gripTrashSearchFixture(0,3);
  const done=apply(f.state,"runner",a=>a.type==="play_event"&&a.source===f.source);
  const event=structuredClone(getPlayerView(done,"corp").publicEvents.at(-1)!);
  const extra={effectId:0,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,
    amount:1,sourceDefinitionId:38,reason:"card_effect"};
  event.publicPayload.resolvedEffects=[extra];
  const cards=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.title}]));
  const plan=chronicleSequencePresentation([event],cards,"en");
  expect(plan.diagnostics).toEqual([]);
  expect(plan.resultLists.present(event).publicPayload.resolvedEffects).toContainEqual(extra);
  const html=renderToStaticMarkup(<IntlProvider locale="en" messages={en} timeZone="UTC">
    <ChroniclePanel events={[event]} side="corp" cardDetailsById={{}} cardPresentationsById={cards}
      displayMode="text-card" detailMode="full" cardLanguage="en" onFocusCard={()=>{}}/>
  </IntlProvider>);
  expect(markupAttributes(html,"div","data-read-key").filter(key=>key===event.eventId+":effect:"+extra.effectId)).toHaveLength(1);
  expect(accessibleCreditText(html)).toContain("gained 1 credit");
});
