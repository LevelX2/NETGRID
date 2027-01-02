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
  hashState, replayEvents, isHiddenInfoBarrierEvent, redactPublicEventForSide,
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
import { accessibleCreditText, markupAttributes, markupElementTexts } from "../test-utils/markup";
import { applyMatchChronicleDelta, buildMatchChronicleDelta, matchChronicleCursor,
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT, type PublicGameEvent, type Side, type GameState } from "@netgrid/shared";
import { buildSidePayload, visibleEventTail } from "../../server/src/multiplayer-payload";
import { projectEngineEventToServerRecord, projectReplayEventsForPerspective } from "../../server/src/event-projection";
import { advancePublicEventHistory, initialPublicEventHistory } from "../../server/src/public-event-history";
import { spectatorEvent } from "../../server/src/spectator-view";
import type { StoredMatch } from "../../server/src/multiplayer";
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

/** Controlled starting position only. The actual actions and public history
 * are generated once, independently of the three presentation languages. */
function catalogueBoundaryHistory() {
  const initial = fixture(2);
  initial.runner.clicks = SIDE_PAYLOAD_EVENT_TAIL_LIMIT + 1;
  add(initial,1236,"pico","stack");
  for (const id of initial.runner.stack.slice()) {
    if (id === "found" || id === "pico") continue;
    initial.runner.stack = initial.runner.stack.filter(card=>card!==id);
    initial.runner.heap.push(id);
    Object.assign(initial.cardInstances[id]!,{faceup:true,rezzed:true,zone:{side:"runner",zone:"heap"}});
  }
  for (const [i,definition] of [668,733,668,733].entries()) add(initial,definition,`pico-candidate-${i}`,"stack");
  const opening = play(initial);
  const offered = choose(opening,["card_pico","card_found"]);
  const installed = choose(offered,[installOption(offered,"pico")]);
  const selection = installed.pendingChoice!.options.find(o=>o.selectable !== false && typeof o.value === "string" && installed.runner.stack.includes(o.value))!;
  const selectedId = String(selection.value);
  const selectedDefinition = installed.cardInstances[selectedId]!.definitionId;
  const selected = choose(installed,[selection.id]);
  const rest = selected.pendingChoice!.options.slice().reverse();
  const remainder = rest.map(o=>String(o.value));
  const done = choose(selected,rest.map(o=>o.id));
  const pilot = done.eventLog.slice(initial.eventLog.length);
  const firstFull = SIDE_PAYLOAD_EVENT_TAIL_LIMIT - pilot.length;
  const windows: { state: GameState; following: number }[] = [];
  let state = done;
  for (let following=1; following<=firstFull+pilot.length; following++) {
    state = apply(state,offer(state,"runner",a=>a.type==="gain_credit"));
    if (following >= firstFull-1) windows.push({state,following});
  }
  const replay = replayEvents(initial,state.eventLog.slice(initial.eventLog.length));
  const recordFor = (event: GameState["eventLog"][number])=>projectEngineEventToServerRecord(initial.matchId,event,isHiddenInfoBarrierEvent(event),0);
  const records = state.eventLog.map(recordFor);
  const prefix = initial.eventLog.slice(0,-1).map(recordFor);
  const replayRecords = [...prefix,...replay.state.eventLog.map(recordFor)];
  let history = initialPublicEventHistory();
  const stored = records.map(event=>{
    const next = advancePublicEventHistory(history,event.publicPayload);
    history=next.after;
    return {...event,history:next.stored};
  });
  return {initial,opening,offered,installed,selected,done,pilot,firstFull,windows,state,replay,records,replayRecords,stored,selectedId,selectedDefinition,remainder};
}
let catalogueBoundary: ReturnType<typeof catalogueBoundaryHistory> | undefined;

it.each(["de","en","fr"] as const)("preserves overlapping search and inspection at the 80-event boundary in %s",locale=>{
  const h = catalogueBoundary ??= catalogueBoundaryHistory();
  const {initial,opening,offered,installed,selected,done,pilot,firstFull,windows,state,replay,records,replayRecords,stored,selectedId,selectedDefinition,remainder} = h;
  expect(pilot).toHaveLength(5);
  expect(firstFull).toBe(SIDE_PAYLOAD_EVENT_TAIL_LIMIT-pilot.length);
  expect(opening.runner.credits).toBe(1);
  expect(offered.runner.grip).toEqual(expect.arrayContaining(["pico","found"]));
  expect(pilot.filter(e=>e.publicPayload.shufflePerformed===true || e.publicPayload.shuffled===true).map(e=>e.eventId)).toEqual([pilot[1]!.eventId]);
  expect(installed.runner.rig.hardware).toContain("pico");
  expect(installed.runner.grip).toContain("found");
  expect(installed.runner.credits).toBe(opening.runner.credits);
  expect(installed.runner.clicks).toBe(initial.runner.clicks-1);
  expect(selected.runner.grip).toContain(selectedId);
  expect(done.runner.credits).toBe(installed.runner.credits);
  expect(remainder).toHaveLength(3);
  expect(done.runner.stack.slice(-remainder.length)).toEqual(remainder);
  expect(done.pendingChoice).toBeUndefined();
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  const now="2027-01-02T00:00:00Z";
  const metadata=(side:Side)=>({side,identityCardId:side==="runner"?587:3,deckName:`${side} fixture`,cardPoolSnapshotId:"test",formatProfileId:"test",deckHash:`${side}-fixture`});
  const record = (gameState:GameState,eventLog:StoredMatch["eventLog"],publicHistoryPrefix?:StoredMatch["publicHistoryPrefix"]):StoredMatch=>({
    match:{matchId:initial.matchId,status:"active",mode:"human_vs_human",matchVersion:gameState.stateVersion,isPublic:true,baseline:initial.baseline,
      settings:{rulesFormatId:"unlimited",agendaPointsToWin:7,matchFormat:"single_game"},
      deckSetup:{runnerSnapshotId:"runner-fixture",corpSnapshotId:"corp-fixture",runner:metadata("runner"),corp:metadata("corp")},createdAt:now,updatedAt:now},
    gameState,eventLog,...(publicHistoryPrefix !== undefined ? {publicHistoryPrefix} : {}),sessions:[],tokens:[],actionReceipts:[],undoSnapshots:[],stateSnapshots:[],
  });
  const deps={isAiSide:()=>false,safeDisplayNameFor:()=>undefined,aiTurnPresentationFor:()=>undefined,resultSummaryFor:()=>undefined,retentionProtectionPayload:{retentionProtected:false}};
  const full=(r:StoredMatch,side:Side)=>{
    const p=buildSidePayload(r,side,deps);
    return {...p,playerView:buildMatchPlayerOffer(p.playerView)};
  };
  const ids = (events:PublicGameEvent[])=>events.map(e=>e.eventId);
  const privateInstances=(value:unknown)=>{
    const serialized=JSON.stringify(value);
    for (const id of [selectedId,...remainder]) expect(serialized).not.toContain(id);
  };
  for (const s of [opening,offered,installed,selected,done]) {
    const r=record(s,stored.slice(0,s.eventLog.length));
    const own=full(r,"runner").playerView.pendingChoice;
    if (s!==done) {
      expect(own).toBeDefined();
      expect(own!.options.map(o=>String(o.value))).toEqual(expect.arrayContaining(
        s===opening?["pico","found"]:s===offered?["pico"]:s===installed?[selectedId]:remainder,
      ));
      if (s===offered) expect(own!.options.map(o=>String(o.value))).not.toContain("found");
    } else expect(own).toBeUndefined();
    const corp=full(r,"corp");
    expect(corp.playerView.pendingChoice).toBeUndefined();
    privateInstances(corp);
    const observer=visibleEventTail(r,spectatorEvent);
    privateInstances(observer);
    for (const events of [corp.playerView.publicEvents,observer]) {
      const p=events.at(-1)!.publicPayload;
      if (s===opening) {
        expect(p.publicRevealDefinitionIds).toBeUndefined();
        expect(p.selectedCount).toBeUndefined();
        const receipt=p.chronicleParts?.find(part=>part.receipt.kind==="revealedSearchInstall")?.receipt;
        expect(receipt).toMatchObject({phase:"opened"});
        expect(receipt).not.toHaveProperty("foundDefinitionIds");
        expect(JSON.stringify(p)).not.toContain('"found"');
        expect(JSON.stringify(p)).not.toContain('"pico"');
      } else if (s===offered) {
        expect(p.publicRevealDefinitionIds).toBe("1236,351");
      } else if (s===installed) {
        expect(p.stackInspectionResults?.map(result=>result.facts)).toEqual([{phase:"opened",lookedCount:4}]);
      } else if (s===selected) {
        expect(p.stackInspectionResults?.map(result=>result.facts)).toEqual([{phase:"selected",lookedCount:4,foundDefinitionIds:[selectedDefinition],paidCredits:0,remainderCount:3,remainder:"ordering"}]);
      } else {
        expect(p.stackInspectionResults?.map(result=>result.facts)).toEqual([{phase:"ordered",remainderCount:3}]);
      }
    }
  }
  const titles=Object.fromEntries(listPublicCardViews().map(c=>[c.cardDefinitionId,{title:c.localizations?.[locale]?.title??c.title}]));
  const messages={de,en,fr}[locale];
  const t=createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as unknown as ChronicleTranslate;
  const render=(events:PublicGameEvent[],side:Side|"observer",mode:"simple"|"full")=>renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={titles}
      displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>,
  );
  const paid=t("resultList.paid",{amount:1}), free=t("resultList.paid",{amount:0});
  const foundText=t("details.searchRevealed",{target:[1236,351].map(id=>titles[id]!.title).join(", ")});
  const shuffle=t("details.searchShuffled");
  const installText=t("details.searchInstalled",{credits:0});
  const inspected=t("resultList.inspectionLooked",{count:4});
  const acquired=t("details.stackInspectionAdded",{cards:titles[selectedDefinition]!.title,count:1});
  const bottom=t("details.stackInspectionBottomDone",{count:3});
  const count=(text:string,part:string)=>text.split(part).length-1;
  const searchAction=pilot[0]!.publicPayload.turnActionOrdinalStart;
  expect(pilot[0]!.publicPayload.actionCostClicks).toBe(1);
  if (typeof searchAction !== "number") throw Error("Search action ordinal must be a number");
  const searchBadge=t("actionUse.single",{start:searchAction});
  const hiddenTitles=[...new Set(remainder.map(id=>installed.cardInstances[id]!.definitionId))]
    .filter(id=>id!==selectedDefinition).map(id=>titles[id]!.title);
  const tailLimit=SIDE_PAYLOAD_EVENT_TAIL_LIMIT;
  for (const side of ["runner","corp","observer"] as const) {
    let previous:ReturnType<typeof full>|undefined;
    for (const {state:current,following} of windows) {
      const log=stored.slice(0,current.eventLog.length),tail=log.slice(-tailLimit);
      const r=record(current,log),persisted=record(current,tail);
      const prefixOnly=record(current,tail.map(({history:_,...event})=>event),tail[0]!.history.before);
      const project=side==="observer"?spectatorEvent:(event:PublicGameEvent)=>redactPublicEventForSide(event,side);
      const payload=side==="observer"?undefined:full(r,side);
      const events=payload?.playerView.publicEvents??visibleEventTail(r,project);
      expect(events).toHaveLength(tailLimit);
      expect(visibleEventTail(persisted,project)).toEqual(events);
      expect(visibleEventTail(prefixOnly,project)).toEqual(events);
      expect(visibleEventTail(record(current,records.slice(0,log.length)),project)).toEqual(events);
      if (payload && side!=="observer") {
        expect(full(persisted,side)).toEqual(payload);
        expect(full(prefixOnly,side)).toEqual(payload);
        if (previous) {
          const delta=buildMatchChronicleDelta(matchChronicleCursor(previous)!,payload);
          expect(delta).toBeDefined();
          expect(applyMatchChronicleDelta(previous,delta!)).toEqual(payload);
          expect(ids(events)).toEqual([...ids(previous.playerView.publicEvents).slice(1),current.eventLog.at(-1)!.eventId]);
        }
        previous=payload;
      }
      const replayLog=replayRecords.slice(0,log.length);
      const replayWindow=visibleEventTail(record(current,replayLog),(event,storedEvent)=>side==="observer"
        ? spectatorEvent(event):projectReplayEventsForPerspective([storedEvent],side,replay.state)[0]!);
      expect(replayWindow).toEqual(events);
      privateInstances(events);
      if (following<firstFull) continue;
      const cut=following-firstFull;
      expect(events[0]!.eventId).toBe(current.eventLog[current.eventLog.length-tailLimit]!.eventId);
      expect(ids(events).filter(id=>pilot.some(e=>e.eventId===id))).toEqual(pilot.slice(cut).map(e=>e.eventId));
      for (const mode of ["simple","full"] as const) {
        // The independently projected replayWindow equals events above; the remaining
        // panel inputs (side, mode and the locale-bound render closure) are identical.
        const html=render(events,side,mode);
        const text=accessibleCreditText(html);
        expect(markupAttributes(html,"span","aria-label").filter(label=>label===searchBadge),`search action cut ${cut} (${side}/${mode})`).toHaveLength(cut===0?1:0);
        for (const hidden of hiddenTitles) expect(text).not.toContain(hidden);
        expect(count(text,paid),`search payment cut ${cut} (${side}/${mode})`).toBe(cut===0?1:0);
        expect(count(text,foundText),`search finds cut ${cut} (${side}/${mode})`).toBe(cut<=1?1:0);
        expect(count(text,shuffle),`search shuffle cut ${cut} (${side}/${mode})`).toBe(cut<=1?1:0);
        expect(count(text,`${titles[1236]!.title} ${installText}`)+count(text,t("details.searchInstall_installed",{source:titles[1247]!.title,target:titles[1236]!.title,credits:0})),`installation cut ${cut} (${side}/${mode})`).toBe(cut<=2?1:0);
        expect(count(text,inspected),`inspection count cut ${cut} (${side}/${mode})`).toBe(cut<=3?1:0);
        expect(count(text,acquired),`inspection find cut ${cut} (${side}/${mode})`).toBe(cut<=3?1:0);
        expect(count(text,free),`inspection price cut ${cut} (${side}/${mode})`).toBe(cut<=3?1:0);
        expect(count(text,bottom),`rest cut ${cut} (${side}/${mode})`).toBe(cut<=4?1:0);
        privateInstances(html);
      }
    }
  }
});
