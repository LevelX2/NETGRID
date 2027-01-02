import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import {
  add,
  apply,
  offer,
  assertReplay,
  fixture,
  play,
  choose,
  installOption,
} from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import { markupAttributes, markupElementTexts } from "../test-utils/markup";
import type { PublicGameEvent } from "@netgrid/shared";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  shouldUseCardChoicePanel,
  boardCardActionLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const portal = vi.hoisted(() => vi.fn((children: ReactNode) => children));
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: portal,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => {
  vi.unstubAllGlobals();
  portal.mockClear();
});

function choiceButtonClicks(testId: string) {
  const clicks: (() => void)[] = [];
  function visit(children: ReactNode) {
    Children.forEach(children, (node) => {
      if (
        !isValidElement<{
          children?: ReactNode;
          "data-testid"?: string;
          disabled?: boolean;
          onClick?: () => void;
        }>(node)
      )
        return;
      const props = node.props;
      if (
        node.type === "button" &&
        props["data-testid"] === testId &&
        !props.disabled &&
        props.onClick
      )
        clicks.push(props.onClick);
      visit(props.children);
    });
  }
  visit(portal.mock.lastCall![0]);
  return clicks;
}

it.each(["install", "keep"] as const)(
  "resolves the numbered Fragment Catcher offer in one click (%s)",
  (decision) => {
    const initial = fixture(3);
    initial.runner.clicks = 4;
    initial.cardInstances.found!.definitionId = 733;
    const search = play(initial);
    const offered = choose(search, [
      search.pendingChoice!.options.find((o) => o.value === "found")!.id,
    ]);
    const view = buildMatchPlayerOffer(getPlayerView(offered, "runner"));
    const choice = view.pendingChoice!;
    const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
    const submit = vi.fn();
    const titles = {
      733: { title: "Splitterfänger" },
      1247: { title: "Ersatzteilkatalog" },
    };
    const html = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <CatalogCardPresentationsProvider value={titles}>
          <CardChoicePanel
            choice={choice}
            action={action}
            view={view}
            disabled={false}
            highlighted={false}
            enrichCard={(card) => card}
            onChoiceOptions={submit}
          />
        </CatalogCardPresentationsProvider>
      </IntlProvider>,
    );
    expect(html).toMatch(/Splitterfänger[^<]*2 Credits/);
    expect(html).toContain("keine zusätzliche Aktion");
    expect(submit).not.toHaveBeenCalled();
    const buttons = choiceButtonClicks(`card-choice-${decision}`);
    expect(buttons).toHaveLength(1);
    buttons[0]!();
    const installing = decision === "install";
    expect(submit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ actionId: action.actionId }),
      choice.choiceId,
      installing ? [choice.options[0]!.id] : [],
    );
    const [submitted, choiceId, selectedOptionIds] = submit.mock.calls[0]!;
    const result = applyMatchActionOffer(offered, {
      matchId: offered.matchId,
      side: "runner",
      actionId: submitted.actionId,
      clientKnownStateVersion: offered.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: `catalogue-${decision}`,
      selectedChoices: { choiceId, selectedOptionIds },
    });
    if (!result.ok) throw Error(result.error.code);
    const final = result.state;
    expect(final.pendingChoice).toBeUndefined();
    expect(final.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(final.runner.credits).toBe(installing ? 0 : 2);
    expect(
      installing ? final.runner.rig.hardware : final.runner.grip,
    ).toContain("found");
    for (const side of ["runner", "corp"] as const) {
      expect(
        getPlayerView(final, side).publicEvents.at(-1)!.publicPayload
          .drawInstallStatus,
      ).toBe(installing ? "installed" : "declined");
    }
    assertReplay(initial, final);
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered choices and the actual public chronicle in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const input = fixture(5);
    add(input, 668, "second", "stack");
    const search = play(input);
    const both = choose(search, ["card_found", "card_second"]);
    const secondInstalled = choose(both, [installOption(both, "second")]);
    const bothKept = choose(both, []);
    const poor = fixture(1);
    add(poor, 668, "second", "stack");
    const neither = choose(play(poor), ["card_found", "card_second"]);
    const offered = choose(search, ["card_found"]);
    for (const state of [search, offered, both])
      for (const view of [
        getPlayerView(state, "runner"),
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        expect(shouldUseCardChoicePanel(choice)).toBe(true);
        const action = view.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!;
        const submit = vi.fn();
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <CatalogCardPresentationsProvider value={titles}>
              <CardChoicePanel
                choice={choice}
                action={action}
                view={view}
                disabled={false}
                highlighted={false}
                enrichCard={(card) => card}
                onChoiceOptions={submit}
              />
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        expect(html).toContain(choicePromptPresentationLabel(choice, locale));
        expect(html).not.toMatch(/missing|undefined/);
        if (state === search) {
          expect(choicePromptPresentationLabel(choice, locale)).toContain("2");
          expect(html).toContain('data-testid="card-choice-submit"');
          expect(html).not.toContain('data-testid="card-choice-install"');
          continue;
        }
        expect(choice.options).toHaveLength(state === both ? 2 : 1);
        expect(html).toContain(messages.Actions.cardChoice.submit.installNow);
        expect(html).toContain(
          state === both
            ? messages.Actions.cardChoice.submit.skipInstall
            : messages.Actions.cardChoice.submit.keepInHand,
        );
        expect(html).not.toContain('data-testid="card-choice-option"');
        expect(html).not.toContain('data-testid="card-choice-submit"');
        const installs = choiceButtonClicks("card-choice-install");
        expect(installs).toHaveLength(choice.options.length);
        for (const [index, option] of choice.options.entries()) {
          const label = choiceOptionPresentationLabel(
            choice,
            option,
            locale,
            titles,
            view,
          );
          expect(label).toContain(
            boardCardActionLabel(
              view,
              option.runnerInstallAction!,
              titles,
              locale,
            ),
          );
          expect(html).toContain(renderToStaticMarkup(label));
          installs[index]!();
        }
        const keep = choiceButtonClicks("card-choice-keep");
        expect(keep).toHaveLength(1);
        keep[0]!();
        expect(submit.mock.calls).toEqual([
          ...choice.options.map((option) => [
            expect.objectContaining({ actionId: action.actionId }),
            choice.choiceId,
            [option.id],
          ]),
          [expect.objectContaining({ actionId: action.actionId }), choice.choiceId, []],
        ]);
      }
    // Controlled starting fixture only; all subsequent choices are native.
    const pilot = fixture(2);
    add(pilot, 1236, "pico", "stack");
    const originalTargets = new Set(["found", "pico"]);
    for (const id of pilot.runner.stack.slice()) {
      if (originalTargets.has(id)) continue;
      pilot.runner.stack = pilot.runner.stack.filter(card => card !== id);
      pilot.runner.heap.push(id);
      Object.assign(pilot.cardInstances[id]!, { faceup:true, rezzed:true, zone:{side:"runner",zone:"heap"} });
    }
    for (const [index,definition] of [668,733,668,733].entries()) add(pilot,definition,`pico-candidate-${index}`,"stack");
    const pilotTwin = structuredClone(pilot);
    // Controlled hidden twin: alter one nonchosen hidden card's definition
    // before native play; the authorised search facts must remain identical.
    pilotTwin.cardInstances["pico-candidate-0"]!.definitionId=733;
    const twinOpening = play(pilotTwin);
    const twinOffered = choose(twinOpening,["card_pico","card_found"]);
    const twinInstalled = choose(twinOffered,[installOption(twinOffered,"pico")]);
    const pilotOpening = play(pilot);
    const pilotOffered = choose(pilotOpening,["card_pico","card_found"]);
    const pilotInstalled = choose(pilotOffered,[installOption(pilotOffered,"pico")]);
    expect(pilotInstalled.runner.credits).toBe(1);
    expect(pilotInstalled.runner.grip).toContain("found");
    expect(pilotInstalled.pendingChoice?.source).toMatch(/^p3_37\.look_top_stack_take_matching:/);
    const privateChoice = pilotInstalled.pendingChoice!;
    const publicOption = privateChoice.options.find(o=>o.selectable !== false && typeof o.value === "string" && pilotInstalled.runner.stack.includes(o.value));
    expect(publicOption).toBeDefined();
    const pilotRevealed = choose(pilotInstalled,[publicOption!.id]);
    assertReplay(pilot,pilotRevealed);
    const repeated = fixture(4); repeated.runner.clicks=2; add(repeated,1247,"prep2");
    const first = choose(play(repeated),[]);
    const secondOpening = apply(first,offer(first,"runner",a=>a.type==="play_event" && a.source==="prep2"));
    const twice = choose(secondOpening,[]);
    const twiceEvents = getPlayerView(twice,"corp").publicEvents.filter(e=>e.stateVersionAfter>repeated.stateVersion);
    const twicePlan = chronicleSequencePresentation(twiceEvents,titles,locale);
    expect([...twicePlan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7)).toHaveLength(2);
    assertReplay(repeated,twice);
    const eventsAtPilot = (state:typeof pilot, side:"runner"|"corp"|"observer")=>getPlayerView(state,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>pilot.stateVersion);
    for (const side of ["runner","corp","observer"] as const) {
      const events = eventsAtPilot(pilotRevealed,side);
      const parent = events.filter(e=>e.publicPayload.chronicleParts?.some(part=>part.receipt.kind==="revealedSearchInstall"));
      expect(parent).toHaveLength(3);
      expect(events.some(e=>e.publicPayload.publicRevealKind==="reveal" && e.publicPayload.sourceDefinitionId===1236)).toBe(true);
      const [start,middle,end] = parent;
      const plan = chronicleSequencePresentation(events,titles,locale);
      expect(plan.diagnostics).toEqual([]);
      const searchLists=[...plan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7);
      expect(searchLists).toHaveLength(1);
      expect(searchLists[0]!.steps.map(step=>step.step.part.step)).toEqual([0,1,2]);
      const fullResult = formatChronicleResultList(searchLists[0]!,titles,translate);
      const lines = fullResult.resultLines!;
      expect(fullResult.actionUse).toBeDefined();
      expect(lines.filter(line=>line.text===translate("resultList.paid",{amount:1}))).toHaveLength(1);
      expect(lines.some(line=>line.cardDefinitionIds.includes(351)&&line.cardDefinitionIds.includes(1236))).toBe(true);
      const priceIndex=lines.findIndex(line=>line.key==="search:progress");
      expect(lines[priceIndex]).toEqual({key:"search:progress",text:`${titles[1236]!.title} ${translate("details.searchInstalled",{credits:0})}`,cardDefinitionIds:[1236]});
      expect(lines.slice(0,priceIndex).some(line=>line.key==="search:found")).toBe(true);
      expect(lines.some(line=>line.pending)).toBe(false);
      const twinPlan=chronicleSequencePresentation(eventsAtPilot(twinInstalled,side),titles,locale);
      const twinList=[...twinPlan.resultLists.listsByAnchor.values()].flat().find(p=>p.startId===7)!;
      expect(formatChronicleResultList(twinList,titles,translate).resultLines).toEqual(lines);
      // Synthetic independent public result on the actual terminal event; it
      // is not a recorded game event and the search owner may not consume it.
      const combined=structuredClone(parent);
      const effects=combined[2]!.publicPayload.resolvedEffects ?? [];
      const extra={effectId:effects.length,kind:"gain_credits" as const,visibility:"public" as const,side:"runner" as const,amount:1,sourceDefinitionId:351,reason:"card_effect"};
      combined[2]!.publicPayload.resolvedEffects=[...effects,extra];
      expect(chronicleSequencePresentation(combined,titles,locale).present(combined[2]!).publicPayload.resolvedEffects).toContainEqual(extra);

      for(const mode of ["simple","medium","full"] as const) {
        const render=(input:PublicGameEvent[])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={input} side={side} cardDetailsById={{}} cardPresentationsById={titles} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
        const html=render(events);
        const badgeTitle=fullResult.actionUse!.title;
        const badges=(value:string,title:string)=>markupAttributes(value,"span","aria-label").filter(label=>label===title);
        expect(badges(html,badgeTitle)).toHaveLength(1);
        const repeatedHtml=render(twiceEvents);
        const repeatedBadges=[...twicePlan.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7).map(p=>formatChronicleResultList(p,titles,translate).actionUse!.title);
        expect(repeatedBadges).toHaveLength(2);
        for (const title of repeatedBadges) expect(badges(repeatedHtml,title)).toHaveLength(1);
        const combinedHtml=render(combined);
        expect(badges(combinedHtml,badgeTitle)).toHaveLength(1);
        expect(markupAttributes(combinedHtml,"div","data-read-key").filter(key=>key===`${combined[2]!.eventId}:effect:${extra.effectId}`)).toHaveLength(1);
        expect(html).toContain(translate("details.searchShuffled"));
        expect(html).toContain(translate("details.searchInstalled",{credits:0}));
        expect(render([start!, ...events])).toBe(html);
        const clipped=render([end!]);
        const clippedTitle=translate("details.searchInstall_installed",{source:titles[1247]!.title,target:titles[1236]!.title,credits:0});
        expect(markupElementTexts(clipped,"strong",undefined,true)).toContain(clippedTitle);
        expect(clipped).not.toContain(translate("details.searchShuffled"));
        expect(badges(clipped,badgeTitle)).toHaveLength(0);
        // The installation itself opens Pico’s inspection. Only that new sequence survives the cut.
        expect(markupAttributes(clipped,"li","data-result-status")).toEqual(["result","open"]);
      }
      for(const variant of [[middle!,end!],[start!,end!]]) {
        const fragmented=chronicleSequencePresentation(variant,titles,locale);
        expect(fragmented.diagnostics.length).toBeGreaterThan(0);
        expect([...fragmented.resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7).every(p=>p.steps.length===1)).toBe(true);
      }
      const bad=structuredClone(parent);
      bad[2]!.publicPayload.drawInstallCredits=-1;
      const invalid=chronicleSequencePresentation(bad,titles,locale);
      expect(invalid.diagnostics.some(d=>d.code==="invalid_receipt")).toBe(true);
      expect(formatChronicleEvent(bad[2]!,side,{translate,cardPresentationsById:titles}).diagnostic).toBe("revealed-search-install-invalid");
      const conflicting=structuredClone(parent);
      const claim=conflicting[1]!.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="revealedSearchInstall")!;
      conflicting[1]!.publicPayload.chronicleParts!.push(structuredClone(claim));
      const conflict=chronicleSequencePresentation(conflicting,titles,locale);
      expect(conflict.diagnostics.length).toBeGreaterThan(0);
      expect(conflict.resultLists.claimsByEvent.get(conflicting[1]!.eventId)?.renderedSearchPrimary).not.toBe(true);
      const missing=structuredClone(parent);
      delete missing[2]!.publicPayload.revealedSearchInstall;
      missing[2]!.publicPayload.chronicleParts=missing[2]!.publicPayload.chronicleParts!.filter(p=>p.receipt.kind!=="revealedSearchInstall");
      expect(chronicleSequencePresentation(missing,titles,locale).diagnostics.some(d=>d.code==="invalid_part")).toBe(true);
      const revised=structuredClone(parent); revised[2]!.historyRevision=(revised[2]!.historyRevision??0)+1;
      expect([...chronicleSequencePresentation(revised,titles,locale).resultLists.listsByAnchor.values()].flat().filter(p=>p.startId===7)).toHaveLength(1);
    }
    const installed = choose(offered, [installOption(offered, "found")]);
    const declined = choose(offered, []);
    const unavailable = choose(play(fixture(1)), ["card_found"]);
    const empty = choose(search, []);
    for (const state of [
      search,
      offered,
      installed,
      declined,
      unavailable,
      empty,
      both,
      secondInstalled,
      bothKept,
      neither,
    ]) {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        const event = events.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        const status = event.publicPayload.drawInstallStatus;
        if (typeof status === "string")
          expect(item.title).toContain(
            translate(`details.searchInstall_${status}`, {
              source: titles[1247]!.title,
              target: titles[state === secondInstalled ? 668 : 351]!.title,
              credits: state === secondInstalled ? 2 : 4,
            }),
          );
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(titles[1247]!.title);
        expect(state.runner.clicks).toBe(input.runner.clicks - 1);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (
          state === installed ||
          state === declined ||
          state === unavailable
        ) {
          expect(html).toContain(titles[351]!.title.replace(/&/g, "&amp;"));
          // The reveal/move/shuffle result must survive the subsequent install decision.
          expect(html).toContain(
            {
              de: "Stack gemischt",
              en: "shuffled the stack",
              fr: "pile mélangée",
            }[locale],
          );
        }
        if (state === installed || state === secondInstalled) {
          const id=state===secondInstalled?668:351, credits=state===secondInstalled?2:4;
          const searchPlan=chronicleSequencePresentation(events,titles,locale);
          const result=[...searchPlan.resultLists.listsByAnchor.values()].flat().find(plan=>plan.steps[0]?.step.part.receipt.kind==="revealedSearchInstall")!;
          const rows=formatChronicleResultList(result,titles,translate).resultLines!;
          const priceIndex=rows.findIndex(line=>line.key==="search:progress");
          expect(rows[priceIndex]).toEqual({key:"search:progress",text:`${titles[id]!.title} ${translate("details.searchInstalled",{credits})}`,cardDefinitionIds:[id]});
          expect(rows.slice(0,priceIndex).some(line=>line.key==="search:found")).toBe(true);
        }
        if ([both, secondInstalled, bothKept, neither].includes(state)) {
          for (const id of [351, 668])
            expect(html).toContain(titles[id]!.title.replace(/&/g, "&amp;"));
          if (state === secondInstalled) {
            expect(state.runner.rig.hardware).toContain("second");
            expect(state.runner.grip).toContain("found");
          }
        }
        if (state === search || state === empty)
          expect(html).not.toContain("R&amp;D Interface");
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders the two native finds with only the affordable second installation in %s",
  locale => {
    const messages = { de, en, fr }[locale];
    const titles = Object.fromEntries(listPublicCardViews().map(c => [
      c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
    ]));
    const t = createTranslator({ locale, messages, namespace: "Chronicle",
      onError: error => { throw error; } }) as unknown as ChronicleTranslate;
    const input = fixture(3);
    add(input, 668, "second", "stack");
    const start = play(input);
    expect(start.runner.credits).toBe(2);
    const offered = choose(start, ["card_found", "card_second"]);
    const eligible = offered.pendingChoice!.options.filter(o => o.selectable !== false);
    expect(eligible.map(o => o.value)).toEqual(["second"]);
    expect(eligible[0]!.metadata?.installPoolCreditCost).toBe(2);
    const final = choose(offered, [installOption(offered, "second")]);
    expect(final.runner.rig.hardware).toContain("second");
    expect(final.runner.grip).toContain("found");
    expect(final.runner.credits).toBe(0);
    expect(offered.randomCounter).toBeGreaterThan(start.randomCounter);
    expect(final.randomCounter).toBe(offered.randomCounter);
    assertReplay(input, final);
    const source = titles[1247]!.title, first = titles[351]!.title, second = titles[668]!.title;
    const paid = t("resultList.paid", { amount: 1 });
    const shuffled = t("details.searchShuffled");
    const found = t("details.searchRevealed", { target: [first, second].join(", ") });
    const installed = t("details.searchInstall_installed", { source, target: second, credits: 2 });
    const installRow = second + " " + t("details.searchInstalled", { credits: 2 });
    for (const side of ["runner", "corp", "observer"] as const) {
      const events = getPlayerView(final, side === "observer" ? "corp" : side, side === "observer" ? {publicTable:true} : {})
        .publicEvents.filter(e => e.stateVersionAfter > input.stateVersion);
      const parent = events.filter(e => e.publicPayload.chronicleParts?.some(part => part.receipt.kind === "revealedSearchInstall"));
      expect(parent).toHaveLength(3);
      const [opening, reveal, terminal] = parent;
      const single = (event: PublicGameEvent, cards = titles) =>
        formatChronicleEvent(event, side, { translate:t, cardPresentationsById:cards });
      expect(single(opening!).title).toBe([t("resultList.played", {source}), paid, t("resultList.searchOpen")].join(" "));
      expect(single(reveal!).title).toBe([found, shuffled, t("details.searchInstall_offered", {source})].join(" · "));
      const closing = single(terminal!);
      expect(closing.title).toBe(installed);
      expect(closing.title).not.toContain(paid);
      expect(closing.actionUse).toBeUndefined();
      const plan = chronicleSequencePresentation(parent, titles, locale);
      expect(plan.diagnostics).toEqual([]);
      const lists = [...plan.resultLists.listsByAnchor.values()].flat().filter(p => p.steps[0]!.step.part.receipt.kind === "revealedSearchInstall");
      expect(lists).toHaveLength(1);
      const item = formatChronicleResultList(lists[0]!, titles, t);
      expect(item.resultLines?.map(row => [row.text, row.cardDefinitionIds])).toEqual([
        [paid, []], [found + " · " + shuffled, [351, 668]], [installRow, [668]],
      ]);
      const withoutTitle: Record<string, {title:string; displayTitle?:string}> = { ...titles };
      // An explicitly empty resolved title also excludes the registered asset
      // title fallback in DE/FR: the required public title really is missing.
      withoutTitle[668] = { title: "", displayTitle: "" };
      const invalid = chronicleSequencePresentation(parent, withoutTitle, locale);
      expect(invalid.diagnostics).toContainEqual(expect.objectContaining({eventId: terminal!.eventId, code:"invalid_receipt"}));
      expect(single(terminal!, withoutTitle).diagnostic).toBe("revealed-search-install-invalid");
      // Controlled extracts: cut and middle gap; revision is deliberately
      // modified outside game recording, never a new native event.
      const revised = structuredClone(parent);
      revised[2]!.historyRevision = (revised[2]!.historyRevision ?? 0) + 1;
      expect(chronicleSequencePresentation(revised, titles, locale).diagnostics).toEqual([]);
      const gap = [opening!, terminal!];
      expect(chronicleSequencePresentation(gap, titles, locale).diagnostics.length).toBeGreaterThan(0);
      for (const mode of ["simple", "full"] as const) {
        const render = (data: PublicGameEvent[], cards = titles) => renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel
            events={data} side={side} cardDetailsById={{}} cardPresentationsById={cards}
            displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} />
          </IntlProvider>);
        const text = (html:string) => markupElementTexts(html, "li", undefined, true);
        const html = render(parent);
        for (const row of [paid, found + " · " + shuffled, installRow]) expect(text(html).filter(line => line === row)).toHaveLength(1);
        const badge = item.actionUse!.title;
        const badges = (html:string) => markupAttributes(html, "span", "aria-label").filter(x => x === badge).length;
        expect(badges(html)).toBe(1);
        const clipped = render([terminal!]);
        expect(markupElementTexts(clipped, "strong", undefined, true)).toContain(installed);
        expect(text(clipped)).not.toContain(paid);
        expect(text(clipped)).not.toContain(found + " · " + shuffled);
        expect(badges(clipped)).toBe(0);
        const gaps = render(gap);
        expect(markupElementTexts(gaps, "strong", undefined, true)).toContain(installed);
        expect(text(gaps)).not.toContain(found + " · " + shuffled);
        expect(badges(gaps)).toBe(1);
        const revisedRows = text(render(revised));
        for (const row of [paid, found + " · " + shuffled, installRow]) expect(revisedRows.filter(line => line === row)).toHaveLength(1);
        expect(render(parent, withoutTitle)).toContain(t("panel.sequenceInvalid", {eventId:terminal!.eventId}));
      }
    }
  },
);
