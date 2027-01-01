import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { projectChronicleSequences, type PublicGameEvent } from "@netgrid/shared";
import { apply, applyChoices, MECHANIC_SMOKE_GAMES, moveRunnerCardToGrip, putRunnerCardOnTopOfStack, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, install } from "../../../tests/cards/acquisition-removal/fixture";
import { accessibleCreditText, markupAttributes, markupText } from "../test-utils/markup";
import { derek, wordFixture } from "../../../tests/cards/word-on-the-street/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { revealedSearchInstallStandaloneTitle, formatChronicleResultList } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de", "en", "fr"] as const)("renders native public search results and clipped completion in %s", locale => {
  const messages = { de, en, fr }[locale];
  const titles = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title }]));
  const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: e => { throw e; } }) as unknown as ChronicleTranslate;
  for (const count of [0, 1, 3]) {
    const f = wordFixture();
    const open = apply(f.state, "runner", a => a.source === f.source);
    const ids = f.targets.slice(0, count).map(id => open.pendingChoice!.options.find(o => o.value === id)!.id);
    const end = applyChoices(open, "runner", ids);
    expect(replayEvents(f.state, end.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
    for (const side of ["runner", "corp", "observer"] as const) {
      const events = getPlayerView(end, side === "observer" ? "corp" : side, side === "observer" ? {publicTable: true} : {}).publicEvents.filter(e => e.stateVersionAfter > f.state.stateVersion);
      const plan = chronicleSequencePresentation(events, titles, locale);
      expect(plan.diagnostics).toEqual([]);
      const lists = [...plan.resultLists.listsByAnchor.values()].flat().filter(p => p.startId === 7);
      expect(lists).toHaveLength(1);
      expect(lists[0]!.steps.map(s => s.step.part.step)).toEqual([0, 1]);
      const result = formatChronicleResultList(lists[0]!, titles, t);
      const lines = result.resultLines!;
      expect(lines.filter(l => l.text === t("resultList.paid", {amount: 1}))).toHaveLength(1);
      expect(lines.filter(l => l.cardDefinitionIds.includes(derek)).map(l => l.cardDefinitionIds)).toEqual(count ? [Array(count).fill(derek)] : []);
      expect(lines.some(l => l.text.includes(t("details.searchShuffled")))).toBe(true);
      expect(lines.some(l => l.pending)).toBe(false);
      for (const mode of ["simple", "medium", "full"] as const) {
        const render = (data: PublicGameEvent[]) => renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
        const html = render(events);
        expect(markupText(html).split(t("details.searchShuffled")).length-1).toBe(1);
        expect(markupText(html)).not.toContain(t("details.stackShuffled"));
        expect(accessibleCreditText(html).split(t("resultList.paid", {amount: 1})).length-1).toBe(1);
        expect(markupAttributes(html,"span","aria-label").filter(label=>label===result.actionUse!.title)).toHaveLength(1);
        expect(html).not.toContain(t("details.searchInstalled", {credits: 0}));
        const clipped = render([events.at(-1)!]);
        expect(markupText(clipped).split(t("details.searchShuffled")).length-1).toBe(1);
        expect(markupText(clipped)).not.toContain(t("details.stackShuffled"));
        expect(accessibleCreditText(clipped)).not.toContain(t("resultList.paid", {amount: 1}));
        expect(clipped).not.toContain(t("details.searchInstalled", {credits: 0}));
      }
    }
  }
});


it.each(["de", "en", "fr"] as const)("renders actual Tool Index activation and its independent trash in %s", locale => {
  const messages = { de, en, fr }[locale];
  const titles = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title }]));
  const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: e => { throw e; } }) as unknown as ChronicleTranslate;
  const f = install(fixture(),661);
  const open = apply(f.state,"runner",a=>a.type==="activated_card_ability" && a.source===f.id);
  const target = open.pendingChoice!.options.find(o => o.selectable!==false && open.cardInstances[String(o.value)]?.definitionId===223)!;
  const end = applyChoices(open,"runner",[target.id]);
  expect(replayEvents(f.state,end.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
  for(const side of ["runner","corp","observer"] as const) {
    const events = getPlayerView(end,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    const plan = chronicleSequencePresentation(events,titles,locale);
    expect(plan.diagnostics).toEqual([]);
    const list = [...plan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7);
    expect(list).toHaveLength(1);
    const result = formatChronicleResultList(list[0]!,titles,t);
    expect(result.title).toBe(t("resultList.activated",{source:titles[661]!.title}));
    const searchOpen=t("resultList.searchOpen"),trashText=t("details.sourceTrashed",{source:titles[661]!.title});
    const opening=events[0]!,prefix=`${opening.historyRevision??0}:${opening.eventId}`;
    expect(open.runner.credits).toBe(f.state.runner.credits);
    expect(revealedSearchInstallStandaloneTitle(opening,titles,t)).toBe([result.title,trashText,searchOpen].join(" "));
    expect(formatChronicleResultList({...list[0]!,steps:[list[0]!.steps[0]!] },titles,t).resultLines).toEqual([
      {key:`${prefix}:search-source-trash`,text:trashText,cardDefinitionIds:[]},{key:"search:progress",text:searchOpen,cardDefinitionIds:[],pending:true}]);
    expect(result.resultLines!.map(line=>line.key)).toEqual([`${prefix}:search-source-trash`,"search:found"]);
    expect(result.resultLines!.filter(l=>l.cardDefinitionIds.includes(223))).toHaveLength(1);
    // Synthetic independent public effect on the actual completion; not a recorded game event.
    const augmented=structuredClone(events);
    const terminal=augmented.at(-1)!;
    const effects=terminal.publicPayload.resolvedEffects ?? [];
    const extra={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:661,reason:"card_effect"};
    terminal.publicPayload.resolvedEffects=[...effects,extra];
    expect(chronicleSequencePresentation(augmented,titles,locale).present(terminal).publicPayload.resolvedEffects).toContainEqual(extra);
    for (const mode of ["simple","medium","full"] as const) {
      const render=(data:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
      const text=markupText(render(events));
      const trash=t("details.sourceTrashed",{source:titles[661]!.title});
      expect(text.split(trash).length-1).toBe(1);
      expect(text.split(t("details.searchShuffled")).length-1).toBe(1);
      expect(text).not.toContain(t("details.stackShuffled"));
      expect(text).not.toContain(t("details.searchInstalled",{credits:0}));
      const augmentedHtml=render(augmented);
      expect(markupAttributes(augmentedHtml,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
    }
  }
});

it.each(["de", "en", "fr"] as const)("renders two actual paid Short Circuit searches separately in %s", locale => {
  const messages = { de, en, fr }[locale];
  const titles = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title }]));
  const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: e => { throw e; } }) as unknown as ChronicleTranslate;
  let state = toRunnerTurn(MECHANIC_SMOKE_GAMES.hiddenZone("chronicle-short-circuit-twice"));
  state.runner.credits = 20;
  moveRunnerCardToGrip(state, 389);
  const firstTarget = putRunnerCardOnTopOfStack(state, 591);
  state = apply(state, "runner", a => state.cardInstances[a.source]?.definitionId === 389);
  const source = state.runner.rig.resources.find(id => state.cardInstances[id]?.definitionId === 389)!;
  const before = state;
  const firstOpen = apply(state, "runner", a => a.type === "activated_card_ability" && a.source === source);
  const firstSelected = firstOpen.pendingChoice!.options.find(o => o.value === firstTarget)!;
  state = applyChoices(firstOpen, "runner", [firstSelected.id]);
  const secondOpen = apply(state, "runner", a => a.type === "activated_card_ability" && a.source === source);
  const secondSelected = secondOpen.pendingChoice!.options.find(o => o.selectable !== false && secondOpen.cardInstances[String(o.value)]?.definitionId !== 591)!;
  expect(secondSelected).toBeDefined();
  const secondDefinition = secondOpen.cardInstances[String(secondSelected.value)]!.definitionId;
  const end = applyChoices(secondOpen, "runner", [secondSelected.id]);
  expect(end.runner.credits).toBe(before.runner.credits - 2);
  expect(replayEvents(before, end.eventLog.slice(before.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
  for (const side of ["runner", "corp", "observer"] as const) {
    const events = getPlayerView(end, side === "observer" ? "corp" : side, side === "observer" ? {publicTable: true} : {}).publicEvents.filter(e => e.stateVersionAfter > before.stateVersion);
    const plan = chronicleSequencePresentation(events, titles, locale);
    expect(plan.diagnostics).toEqual([]);
    const lists = [...plan.resultLists.listsByAnchor.values()].flat().filter(p => p.startId === 7);
    expect(lists.map(l => l.steps.map(s => s.step.part.step))).toEqual([[0,1],[0,1]]);
    const results = lists.map(l => formatChronicleResultList(l, titles, t));
    const paid = t("resultList.paid", {amount: 1});
    const shuffle = t("details.searchShuffled");
    for (const [i,list] of lists.entries()) {
      const opening=events[i*2]!,pending=t("resultList.searchOpen");
      const key=`${opening.historyRevision??0}:${opening.eventId}:search-cost`;
      expect(revealedSearchInstallStandaloneTitle(opening,titles,t)).toBe([results[i]!.title,paid,pending].join(" "));
      expect(formatChronicleResultList({...list,steps:[list.steps[0]!] },titles,t).resultLines).toEqual([
        {key,text:paid,cardDefinitionIds:[]},{key:"search:progress",text:pending,cardDefinitionIds:[],pending:true}]);
      expect(results[i]!.resultLines!.map(line=>line.key)).toEqual([key,"search:found"]);
    }
    const badges = results.map(r => r.actionUse!.title);
    expect(new Set(badges).size).toBe(2);
    for (const [i, definition] of [591, secondDefinition].entries()) {
      expect(results[i]!.resultLines!.filter(l => l.text === paid)).toHaveLength(1);
      expect(results[i]!.resultLines!.filter(l => l.cardDefinitionIds.includes(definition)).map(l => l.cardDefinitionIds)).toEqual([[definition]]);
    }
    const augmented = structuredClone(events);
    const terminal = augmented.at(-1)!;
    const effects = terminal.publicPayload.resolvedEffects ?? [];
    // Controlled synthetic independent result, not a recorded game event.
    const extra = {effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:389,reason:"card_effect"};
    terminal.publicPayload.resolvedEffects = [...effects, extra];
    for (const mode of ["simple", "medium", "full"] as const) {
      const render = (data: PublicGameEvent[]) => renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
      const html = render(augmented);
      expect(markupText(html).split(shuffle).length-1).toBe(2);
      for (const definition of [591, secondDefinition]) expect(markupText(html)).toContain(titles[definition]!.title);
      expect(accessibleCreditText(html).split(paid).length-1).toBe(2);
      for (const badge of badges) expect(markupAttributes(html,"span","aria-label").filter(label=>label===badge)).toHaveLength(1);
      expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
      const clipped = render(augmented.slice(1));
      expect(markupText(clipped).split(shuffle).length-1).toBe(2);
      expect(accessibleCreditText(clipped).split(paid).length-1).toBe(1);
      expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[0])).toHaveLength(0);
      expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[1])).toHaveLength(1);
      expect(markupAttributes(clipped,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
    }
  }
});

it("preserves independent public results on controlled search-only binding conflicts and a newer accepted revision", () => {
  const locale = "en";
  const messages = en;
  const titles = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { title: c.localizations?.en?.title ?? c.title }]));
  const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: e => { throw e; } }) as unknown as ChronicleTranslate;
  const f = wordFixture();
  const open = apply(f.state, "runner", a => a.source === f.source);
  const target = open.pendingChoice!.options.find(o => o.value === f.targets[0])!;
  const end = applyChoices(open,"runner",[target.id]);
  const events = getPlayerView(end,"corp").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
  expect(events).toHaveLength(2);
  // Controlled modifications to native public data, not recorded game events.
  const variants = ["duplicate","competing","origin","amount","phase"] as const;
  const changed = (kind: typeof variants[number] | "revision") => {
    const data = structuredClone(events);
    const terminal = data[1]!;
    const parts = terminal.publicPayload.chronicleParts!;
    const search = parts.find(p => p.receipt.kind === "revealedSearchInstall")!;
    if (kind === "duplicate") parts.push(structuredClone(search));
    if (kind === "competing") parts.push({...structuredClone(search), originStateVersion: search.originStateVersion - 1});
    if (kind === "origin") search.sourceDefinitionId = 389;
    if (kind === "amount") terminal.publicPayload.movedCardCount = 0;
    if (kind === "phase") search.receipt = {kind:"revealedSearchInstall",phase:"empty",foundDefinitionIds:[]};
    if (kind === "revision") terminal.historyRevision = (data[0]!.historyRevision ?? 0) + 1;
    const effects = terminal.publicPayload.resolvedEffects ?? [];
    const extra = {effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:389,reason:"card_effect"};
    terminal.publicPayload.resolvedEffects = [...effects,extra];
    return {data,terminal,extra};
  };
  for (const kind of [...variants,"revision"] as const) {
    const {data,terminal,extra}=changed(kind);
    const projection=projectChronicleSequences(data);
    const plan=chronicleSequencePresentation(data,titles,locale);
    const continuous=projection.sequences.filter(s=>s.condition==="continuous" && s.steps[0]?.part.receipt.kind==="revealedSearchInstall");
    if (kind==="revision") {
      expect(projection.diagnostics).toEqual([]);
      expect(continuous).toHaveLength(1);
      expect(continuous[0]!.steps.at(-1)!.event.historyRevision).toBe(terminal.historyRevision);
      expect(plan.diagnostics).toEqual([]);
    } else {
      expect(continuous).toHaveLength(0);
      expect(plan.diagnostics.length).toBeGreaterThan(0);
      const groupLists=[...plan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7 && p.steps.length>1);
      expect(groupLists).toHaveLength(0);
    }
    for (const mode of ["simple","medium","full"] as const) {
      const html=renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={data} side="corp" cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
      expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${terminal.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
      if(kind==="revision") {
        expect(markupText(html).split(t("details.searchShuffled")).length-1).toBe(1);
        expect(accessibleCreditText(html).split(t("resultList.paid",{amount:1})).length-1).toBe(1);
      }
    }
  }
});
