import { accessibleCreditText, markupAttributes, markupElementTexts, markupText } from "../test-utils/markup";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { derek, wordFixture, wordOnTheStreet } from "../../../tests/cards/word-on-the-street/fixture";
import { apply, applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const sides = ["runner", "corp", "observer"] as const;
const modes = ["simple", "medium", "full"] as const;
const sources = { de, en, fr };
const occurrences = (text: string, value: string) => text.split(value).length - 1;
const visibleResults = (html: string) => markupElementTexts(html, "li", {name:"data-result-status",value:"result"}, true);

function runSearch(state: ReturnType<typeof wordFixture>["state"], source: string, picked: string[]) {
  const open = apply(state, "runner", a => a.source === source);
  const ids = picked.map(id => open.pendingChoice!.options.find(o => o.value === id)!.id);
  return {open, end: applyChoices(open, "runner", ids)};
}
function eventsFor(state: ReturnType<typeof wordFixture>["state"], side: typeof sides[number], after: number) {
  return getPlayerView(state, side === "observer" ? "corp" : side, side === "observer" ? {publicTable:true} : {}).publicEvents.filter(e => e.stateVersionAfter > after);
}
function presentation(locale: keyof typeof sources) {
  const messages = sources[locale];
  const cards = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, {...c, title:c.localizations?.[locale]?.title ?? c.title}]));
  const t = createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as unknown as ChronicleTranslate;
  const render = (events: PublicGameEvent[], side: typeof sides[number], detailMode: typeof modes[number]) => renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={detailMode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>
  );
  const resultText = (count:number) => [count ? t("details.searchRevealed",{target:Array(count).fill(cards[derek]!.title).join(", ")}) : t("details.searchPrivate",{count:0}), t("details.searchShuffled")].join(" · ");
  const resultLists = (events: PublicGameEvent[]) => [...chronicleSequencePresentation(events,cards,locale).resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7).map(p=>formatChronicleResultList(p,cards,t));
  const paid = t("resultList.paid",{amount:1});
  return {cards,t,render,resultText,resultLists,paid};
}

it.each(["de", "en", "fr"] as const)("shows exactly the completed Word search result list and opening in all views and modes in %s", locale => {
  const {cards,t,render,resultText,resultLists,paid} = presentation(locale);
  for(const count of [0,1,2,3]) {
    const f=wordFixture();
    const picked=f.targets.slice(0,count);
    const {open,end}=runSearch(f.state,f.source,picked);
    for(const id of f.targets) {
      expect(end.runner.grip.includes(id)).toBe(picked.includes(id));
      expect(end.runner.stack.includes(id)).toBe(!picked.includes(id));
    }
    expect(end.runner.stack).toContain(f.control);
    const replay=replayEvents(f.state,end.eventLog.slice(f.state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    for(const side of sides) {
      const events=eventsFor(end,side,f.state.stateVersion);
      expect(events).toHaveLength(2);
      const plan=chronicleSequencePresentation(events,cards,locale);
      expect(plan.diagnostics).toEqual([]);
      const lists=resultLists(events);
      expect(lists).toHaveLength(1);
      const list=lists[0]!;
      expect(list.title).toBe(t("resultList.played",{source:cards[wordOnTheStreet]!.title}));
      expect(list.resultLines!.map(l=>({text:l.text,ids:l.cardDefinitionIds,pending:!!l.pending}))).toEqual([
        {text:paid,ids:[],pending:false},{text:resultText(count),ids:Array(count).fill(derek),pending:false},
      ]);
      const opening=resultLists(eventsFor(open,side,f.state.stateVersion));
      expect(opening).toHaveLength(1);
      expect(opening[0]!.resultLines!.map(l=>({text:l.text,ids:l.cardDefinitionIds,pending:!!l.pending}))).toEqual([
        {text:paid,ids:[],pending:false},{text:t("resultList.searchOpen"),ids:[],pending:true},
      ]);
      for(const mode of modes) {
        const html=render(events,side,mode);
        const replayHtml=render(eventsFor(replay.state,side,f.state.stateVersion),side,mode);
        expect(visibleResults(replayHtml)).toEqual(visibleResults(html));
        expect(markupAttributes(replayHtml,"span","aria-label").filter(label=>label===list.actionUse!.title)).toHaveLength(1);
        expect(visibleResults(html)).toEqual([paid,resultText(count)]);
        expect(markupAttributes(html,"span","aria-label").filter(label=>label===list.actionUse!.title)).toHaveLength(1);
        expect(occurrences(markupText(html),cards[wordOnTheStreet]!.title)).toBe(1);
        expect(markupText(html)).not.toContain(t("details.stackShuffled"));
        expect(html).not.toContain(cards[346]!.title);
        expect(html).not.toMatch(/\/api\/card-images\/346(?:[?"'/]|$)/u);
        if(side!=="runner") for(const id of [f.control,f.controlResource,...f.targets]) expect(html).not.toContain(id);
        const opened=render(eventsFor(open,side,f.state.stateVersion),side,mode);
        expect(visibleResults(opened)).toEqual([paid]);
        expect(markupElementTexts(opened,"li",{name:"data-result-status",value:"open"})).toEqual([t("resultList.searchOpen")]);
        const clipped=render(events.slice(1),side,mode);
        // The clipped completion is an individual native receipt, not a joined list.
        expect(occurrences(markupText(clipped), resultText(count))).toBe(1);
        expect(occurrences(markupText(clipped), cards[derek]!.title)).toBe(count);
        expect(accessibleCreditText(clipped)).not.toContain(paid);
        expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===list.actionUse!.title)).toHaveLength(0);
      }
    }
  }
});

it.each(["de", "en", "fr"] as const)("keeps two real Word plays and the independent same-source result separate in %s", locale=>{
  const {cards,render,resultText,resultLists,paid}=presentation(locale);
  // Artificial starting fixture with two physical copies of the event.
  const f=wordFixture();
  const secondSource="runner-word-source-second";
  f.state.cardInstances[secondSource]={...structuredClone(f.state.cardInstances[f.source]!),instanceId:secondSource};
  f.state.runner.grip.push(secondSource);
  f.state.runner.credits=2;
  const first=runSearch(f.state,f.source,f.targets.slice(0,2));
  const second=runSearch(first.end,secondSource,f.targets.slice(2));
  expect(second.end.runner.credits).toBe(0);
  expect(second.end.runner.grip).toEqual(expect.arrayContaining(f.targets));
  const replay=replayEvents(f.state,second.end.eventLog.slice(f.state.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(second.end));
  for(const side of sides) {
    const events=eventsFor(second.end,side,f.state.stateVersion);
    expect(events).toHaveLength(4);
    const lists=resultLists(events);
    expect(lists.map(l=>l.resultLines!.map(line=>line.cardDefinitionIds))).toEqual([[[],[derek,derek]],[[],[derek,derek]]]);
    const badges=lists.map(l=>l.actionUse!.title);
    expect(new Set(badges).size).toBe(2);
    const augmented=structuredClone(events);
    const last=augmented.at(-1)!;
    const effects=last.publicPayload.resolvedEffects??[];
    // Controlled independent public effect attached only to projected data, not a recorded game event.
    const independent={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:wordOnTheStreet,reason:"card_effect"};
    last.publicPayload.resolvedEffects=[...effects,independent];
    expect(chronicleSequencePresentation(augmented,cards,locale).present(last).publicPayload.resolvedEffects).toContainEqual(independent);
    for(const mode of modes) {
      const html=render(augmented,side,mode);
      const replayHtml=render(eventsFor(replay.state,side,f.state.stateVersion),side,mode);
      expect(visibleResults(replayHtml)).toEqual(visibleResults(html));
      for(const badge of badges) expect(markupAttributes(replayHtml,"span","aria-label").filter(label=>label===badge)).toHaveLength(1);
      expect(visibleResults(html)).toEqual([paid,resultText(2),paid,resultText(2)]);
      expect(occurrences(markupText(html),cards[derek]!.title)).toBe(4);
      for(const badge of badges) expect(markupAttributes(html,"span","aria-label").filter(label=>label===badge)).toHaveLength(1);
      expect(markupAttributes(html,"div","data-read-key").filter(key=>key===`${last.eventId}:effect:${independent.effectId}`)).toHaveLength(1);
      const clipped=render(augmented.slice(1),side,mode);
      expect(visibleResults(clipped)).toEqual([paid,resultText(2)]);
      expect(occurrences(markupText(clipped),cards[derek]!.title)).toBe(4);
      expect(occurrences(accessibleCreditText(clipped),paid)).toBe(1);
      expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[0])).toHaveLength(0);
      expect(markupAttributes(clipped,"span","aria-label").filter(label=>label===badges[1])).toHaveLength(1);
      expect(markupAttributes(clipped,"div","data-read-key").filter(key=>key===`${last.eventId}:effect:${independent.effectId}`)).toHaveLength(1);
    }
  }
});
