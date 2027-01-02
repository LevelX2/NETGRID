import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { accessibleCreditText } from "../test-utils/markup";
import { presentation } from "../test-utils/chronicle-run-start";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  replayEvents, hashState,
} from "@netgrid/engine";
import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  apply,
  applyChoices,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  stackInspectionFixture,
  inspectedStack,
} from "../../../packages/engine/src/test-fixtures/stack-inspection";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  cardCounter,
  setCardCounter,
} from "../../../packages/engine/src/game/state/turn-flags-counters";
import * as engineCards from "@netgrid/cards/engine";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { cardChoiceOrderBadge } from "../features/actions/card-choice-order-badge";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

import { cardSpec as pico } from "../../../packages/cards/src/specs/maintenance-window/mw_r67_pico-t-5-component-tester.card-spec";
vi.mock("@netgrid/cards/engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@netgrid/cards/engine")>();
  return {...actual, engineCardByDefinitionId:vi.fn(actual.engineCardByDefinitionId)};
});
const originalEngineCard = vi.mocked(engineCards.engineCardByDefinitionId).getMockImplementation()!;
const messages = { de, en, fr };
const inspected = pico.engine.lifecycle.on_install[0]!.count;
const plain = (s: string) =>
  accessibleCreditText(s);
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(originalEngineCard);
});

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) => [
    { locale, costPerTaken: 0, maxTaken: 1 },
    { locale, costPerTaken: 2, maxTaken: 2 },
  ]),
)(
  "presents native and numbered choices and chronology in $locale at price $costPerTaken, cap $maxTaken",
  ({ locale, costPerTaken, maxTaken }) => {
    const stock = costPerTaken === pico.engine.lifecycle.on_install[0]!.costPerTaken && maxTaken === pico.engine.lifecycle.on_install[0]!.maxTaken;
    const original = registry.cardImplementationForDefinitionId;
    if (!stock) {
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const rule = original(id);
        return id !== 1236
          ? rule
          : {
              ...rule!,
              lifecycle: {
                ...rule!.lifecycle,
                on_install: rule!.lifecycle!.on_install!.map((effect) =>
                  effect.kind === "look_top_stack_take_matching"
                    ? { ...effect, costPerTaken, maxTaken }
                    : effect,
                ),
              },
            };
      },
    );
    // Parameter variants are deliberately synthetic: keep the canonical CardSpec
    // lifecycle authority consistent with the fixture registry, not the Engine validation.
    vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(id=>{
      const card=originalEngineCard(id);
      if (id!==1236) return card;
      return {...card!,engine:{...card!.engine,lifecycle:{...card!.engine.lifecycle,
        on_install:card!.engine.lifecycle!.on_install!.map(effect=>effect.kind==="look_top_stack_take_matching"?{...effect,costPerTaken,maxTaken}:effect)}}};
    });
    }
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const choiceTranslate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Actions.cardChoice",
      onError: (e) => {
        throw e;
      },
    });
    for (const mode of ["take", "decline", "empty"] as const) {
      let { state, sourceId } = stackInspectionFixture("pico-aster", [668]);
      const top = inspectedStack(state, [591, 668, 227, 1236, 381]);
      const shownCards = [668, 1236]
        .slice(0, maxTaken)
        .map((id) => presentations[id]!.title)
        .join(", ");
      if (mode === "empty")
        for (const id of [...state.runner.stack]) {
          removeFromAllZones(state, id);
          state.runner.heap.push(id);
          state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
        }
      const initial=state;
      const before = state.eventLog.length;
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === sourceId,
      );
      if (mode !== "empty") {
        const offer = buildMatchPlayerOffer(getPlayerView(state, "runner"));
        expect(offer.pendingChoice).toMatchObject({
          minSelections: 0,
          maxSelections: maxTaken,
          cardSearchPresentation: { costPerTaken },
        });
        const takenIds = mode === "take" ? [top[1]!, top[3]!].slice(0, maxTaken) : [];
        const beforeCredits = state.runner.credits;
        state = applyChoices(state, "runner", takenIds.map((id) => `card_${id}`));
        expect(state.runner.credits).toBe(beforeCredits - takenIds.length * costPerTaken);
        for (const id of top) expect(state.runner.grip.includes(id)).toBe(takenIds.includes(id));
        const orderedIds = state.pendingChoice!.options.slice().reverse().map((option) => String(option.value));
        const orderedOffer = buildMatchPlayerOffer(
          getPlayerView(state, "runner"),
        );
        const choice = orderedOffer.pendingChoice!;
        expect(choice).toMatchObject({
          deckTopOrderPresentation: { placement: "bottom", drawCount: 0 },
          selectionOrdering: "ordered",
        });
        const renderChoice = (shownOffer: typeof orderedOffer) =>
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <CatalogCardPresentationsProvider value={presentations}>
                <CardImagePreferenceContext.Provider
                  value={{
                    cardImageSourcePreference: "netgrid",
                    cardLanguage: locale,
                    showSetBadges: true,
                  }}
                >
                  <CardChoicePanel
                    choice={shownOffer.pendingChoice!}
                    action={
                      shownOffer.legalActions.find(
                        (a) => a.type === "resolve_choice",
                      )!
                    }
                    view={shownOffer}
                    disabled={false}
                    highlighted={false}
                    enrichCard={(c) => c}
                    onChoiceOptions={() => {}}
                  />
                </CardImagePreferenceContext.Provider>
              </CatalogCardPresentationsProvider>
            </IntlProvider>,
          );
        const html = renderChoice(orderedOffer);
        expect(plain(renderChoice(offer))).toContain(
          choiceTranslate("effect.acquisitionPrice", { cost: costPerTaken }),
        );
        expect(plain(html)).toContain(presentations[1236]!.title);
        expect(plain(html)).toContain(
          choiceTranslate("effect.deckBottomOrder", {
            deck: choiceTranslate("order.deck.stack"),
            count: choice.maxSelections,
          }),
        );
        for (let index = 0; index < choice.maxSelections; index++) {
          expect(cardChoiceOrderBadge(choice, index, choiceTranslate)).toMatchObject({
            label: String(index + 1),
            ariaLabel: choiceTranslate("order.bottomGroupPosition", {
              position: index + 1,
              count: choice.maxSelections,
            }),
          });
        }
        expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
        const ordered = applyMatchActionOffer(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: orderedOffer.legalActions.find(
            (a) => a.type === "resolve_choice",
          )!.actionId,
          clientKnownStateVersion: state.stateVersion,
          clientKnownMatchVersion: 0,
          idempotencyKey: `numbered-inspection-${mode}`,
          selectedChoices: {
            choiceId: choice.choiceId,
            selectedOptionIds: [...choice.options].reverse().map((o) => o.id),
          },
        });
        if (!ordered.ok) throw Error(ordered.error.message);
        state = ordered.state;
        expect(state.runner.stack.slice(-orderedIds.length)).toEqual(orderedIds);
        expect(state.pendingChoice).toBeUndefined();
      }
      const native=state.eventLog.slice(before);
      const replay=replayEvents(initial,native);
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
      for (const side of ["runner", "corp", "observer"] as const) {
        const events = side==="observer"?native.map(toPublicEvent):getPlayerView(state, side).publicEvents.slice(-native.length);
        const replayPublic=side==="observer"?replay.state.eventLog.slice(-native.length).map(toPublicEvent):getPlayerView(replay.state,side).publicEvents.slice(-native.length);
        expect(replayPublic).toEqual(events);
        const items = events.map(e => formatChronicleEvent(e,side,{
          translate,cardPresentationsById:presentations,
        }));
        expect(items).toHaveLength(mode === "empty" ? 1 : 3);
        for (const item of items) {
          expect(item.title).toContain(presentations[1236]!.title);
          expect(item.diagnostic).toBeUndefined();
        }
        expect(items[0]!.resultLines?.some(row=>row.text===translate(mode==="empty"?
          "resultList.inspectionEmpty":"resultList.inspectionLooked",mode==="empty"?undefined:{count:inspected}))).toBe(true);
        if (mode !== "empty") {
          const rest = mode === "take" ? inspected - maxTaken : inspected;
          expect(items[2]!.resultLines?.some(row=>row.text===translate("details.stackInspectionBottomDone",{count:rest}))).toBe(true);
          if (mode === "take") {
            expect(events[1]!.publicPayload.paidCredits).toBe(costPerTaken * maxTaken);
            expect(items[1]!.resultLines?.map(row=>row.text)).toContain(translate("details.stackInspectionAdded",{
              cards:shownCards,count:maxTaken}));
            expect(items[1]!.resultLines?.map(row=>row.text)).toContain(translate("resultList.paid",{amount:costPerTaken*maxTaken}));
          }
        }
        // Synthetic exchange at one step of the real three-event inspection.
        if (mode === "take" && !costPerTaken && side!=="observer") {
          const ui = presentation(listPublicCardViews(), locale, side);
          const trade = translate("details.runnerBadPublicityCreditSwap", {
            source: presentations[1069]!.title, amount: 2, gained: 6,
          });
          for (const index of [0, 1, 2]) {
            const copy = structuredClone(events);
            Object.assign(copy[index]!.publicPayload, {
              badPublicityTradeResolved: true, badPublicityTradeMode: "runner_gain_credits",
              badPublicityTradeSourceDefinitionId: 1069, badPublicityTradeRemoved: 2,
              badPublicityTradeAgendaPaid: 0, badPublicityTradeCreditsGained: 6,
              creditChanges: [{ side: "runner", before: 4, after: 10 }],
            });
            const rendered = ui.render(copy, "simple");
            expect(rendered.split(trade), rendered).toHaveLength(2);
          }
        }
        const originalEvents = structuredClone(events);
        const render = (length: number, detailMode: "simple" | "medium" | "full", sourceEvents=events) => {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={sourceEvents.slice(0, length)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(chronicleEventProjectionPlan(events.slice(0, length)).suppressedEventIds.size).toBe(0);
          const rendered = plain(html);
          const sourceTitle=presentations[1236]!.title;
          const headings=[...html.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map(m=>plain(m[1]!)).filter(title=>title.includes(sourceTitle));
          expect(headings).toHaveLength(1);
          expect(headings[0]!.split(sourceTitle)).toHaveLength(2);
          for (const id of [591, 227, 381])
            expect(rendered).not.toContain(presentations[id]!.title);
          expect(rendered).not.toMatch(/Auswahl aufgelöst|Choice resolved|Choix résolu/);
          const taken = mode === "take" && length > 1 ? maxTaken : 0;
          for (const id of [668, 1236].slice(0, taken))
            expect(rendered).toContain(presentations[id]!.title);
          if (!taken) expect(rendered).not.toContain(presentations[668]!.title);
          expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
          expect(html.match(new RegExp(`data-read-key="${events[0]!.eventId}:results:`,"g"))).toHaveLength(1);
          return {html,rendered};
        };
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const opening=render(1,detailMode);
          expect(render(1,detailMode,replayPublic).html).toBe(opening.html);
          expect(opening.rendered).toContain(translate("details.installCost",{total:0}));
          expect(opening.rendered).toContain(translate(mode==="empty"?"resultList.inspectionEmpty":"resultList.inspectionLooked",
            mode==="empty"?undefined:{count:inspected}));
          if (mode === "empty") continue;
          expect(opening.html).toContain('data-result-status="open"');
          const count=mode==="take"?maxTaken:0;
          const selected=render(2,detailMode), completed=render(3,detailMode);
          expect(render(2,detailMode,replayPublic).html).toBe(selected.html);
          expect(render(3,detailMode,replayPublic).html).toBe(completed.html);
          const result=count?translate("details.stackInspectionAdded",{cards:shownCards,count}):translate("details.stackInspectionSkipped");
          for (const display of [selected,completed]) {
            expect(display.rendered).toContain(result);
            if(count) expect(display.rendered).toContain(translate("resultList.paid",{amount:count*costPerTaken}));
            expect(display.rendered).toContain(translate("details.installCost",{total:0}));
          }
          expect(selected.rendered).toContain(translate("details.stackInspectionOrderPending",{count:inspected-count}));
          expect(selected.html).toContain('data-result-status="open"');
          expect(completed.rendered).toContain(translate("details.stackInspectionBottomDone",{count:inspected-count}));
          expect(completed.html).not.toContain('data-result-status="open"');
        }
        expect(events).toEqual(originalEvents);
      }
    }
    // An automatic Shell Traders completion has an effect collector rather
    // than its own player action; the actual chronicle must show the Runner.
    let { state, sourceId } = stackInspectionFixture(
      "automatic-chronicle",
      [388],
    );
    const shell = moveRunnerCardCopyToGrip(state, 388);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === shell,
    );
    inspectedStack(state, [591, 602, 227, 1236, 381]);
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "trigger_ability" &&
        a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
        a.payload.targetCardId === sourceId,
    );
    expect(cardCounter(state, sourceId, "shell")).toBe(
      pico.engine.characteristics.numeric.installCost,
    );
    // Controlled final-counter scenario. Pico currently costs zero, so its
    // normal set-aside does not itself produce a last-counter removal.
    setCardCounter(state, sourceId, "shell", 1);
    state = toRunnerTurn(apply(state, "runner", (a) => a.type === "end_turn"));
    expect(cardCounter(state, sourceId, "shell")).toBe(0);
    expect(
      state.runner.rig.hardware,
      "Shell Traders must complete the pending installation",
    ).toContain(sourceId);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(event.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "look_top_stack_take_matching",
          side: "runner",
          sourceDefinitionId: 1236,
          amount: inspected,
        }),
      );
      const effect = event.publicPayload.resolvedEffects!.find(
        (e) => e.kind === "look_top_stack_take_matching",
      )!;
      const projected=chronicleSequencePresentation([event],presentations,locale);
      const list=projected.resultLists.listsByAnchor.get(event.eventId)?.find(plan=>
        plan.steps.some(({step})=>step.part.receipt.kind==="stackInspection"));
      expect(list?.sourceDefinitionId).toBe(1236);
      expect(list?.ownsAction).toBe(false);
      expect(projected.present(event).publicPayload.resolvedEffects?.some(e=>e.effectId===effect.effectId)).toBe(false);
      const html = plain(
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
      );
      expect(html).toContain(presentations[1236]!.title);
      expect(html).toContain(translate("resultList.inspectionLooked",{count:inspected}));
      expect(html).toContain(translate("resultList.inspectionOpen"));
      for (const id of [591, 602, 227, 381])
        expect(html).not.toContain(presentations[id]!.title);
    }
  },
);

it("keeps unrelated or interrupted stack inspections separate", () => {
  let { state, sourceId } = stackInspectionFixture();
  inspectedStack(state, [591, 602, 227, 1236, 381]);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === sourceId,
  );
  state = applyChoices(state, "runner", []);
  state = applyChoices(
    state,
    "runner",
    state.pendingChoice!.options.map((o) => o.id),
  );
  const events = getPlayerView(state, "runner").publicEvents.slice(-3);
  for (const index of [1, 2]) {
    const previous = events[index - 1]!;
    const next = events[index]!;
    for (const changes of [
      { sourceDefinitionId: 602 },
      { stackRemainderCount: 2 },
    ]) {
      const mismatched = {
        ...next,
        publicPayload: { ...next.publicPayload, ...changes },
      };
      const history=[previous,mismatched];
      const display=chronicleSequencePresentation(history);
      expect(display.resultLists.claimsByEvent.get(previous.eventId)?.inspectionPrimary).toBeDefined();
      expect(display.resultLists.claimsByEvent.get(next.eventId)?.inspectionPrimary).toBeUndefined();
      expect(display.diagnostics.some(d=>d.eventId===next.eventId && d.code==="invalid_receipt")).toBe(true);
      // A consistent closed local receipt is still factual, but the wrong
      // legacy primary is not claimed or used to establish a continuation.
      expect([...display.resultLists.listsByAnchor.values()].flat().flatMap(list=>list.steps.map(step=>step.event.eventId))).toContain(next.eventId);
    }
    const interrupted=[previous,{...next,stateVersionBefore:previous.stateVersionBefore}];
    const display=chronicleSequencePresentation(interrupted);
    expect(display.resultLists.claimsByEvent.get(previous.eventId)?.inspectionPrimary).toBeUndefined();
    expect(display.resultLists.claimsByEvent.get(next.eventId)?.inspectionPrimary).toBeUndefined();
    expect([...display.resultLists.listsByAnchor.values()].flat().flatMap(list=>list.steps.map(step=>step.event.eventId))).not.toContain(next.eventId);
    expect(display.diagnostics.some(d=>d.eventId===next.eventId && d.code==="binding_mismatch")).toBe(true);
  }
});

it.each(["de", "en", "fr"] as const)("presents only the second physical Pico find in %s", locale => {
  let {state, sourceId} = stackInspectionFixture("twin", [668, 668]);
  const top = inspectedStack(state, [591, 668, 227, 668]);
  const initial = state;
  const before = state.eventLog.length;
  state = apply(state, "runner", a => a.type === "install_card" && a.source === sourceId);
  const offer = buildMatchPlayerOffer(getPlayerView(state, "runner"));
  expect(offer.pendingChoice).toMatchObject({minSelections:0,maxSelections:1,cardSearchPresentation:{costPerTaken:0}});
  const choice = state.pendingChoice!;
  expect(choice.options.map(o => o.id)).toEqual(expect.arrayContaining([`card_${top[1]}`, `card_${top[3]}`]));
  expect(top[1]).not.toBe(top[3]);
  const credits = state.runner.credits;
  state = applyChoices(state, "runner", [`card_${top[3]}`]);
  expect(state.runner.credits).toBe(credits);
  expect(state.runner.grip).toContain(top[3]);
  expect(state.runner.grip).not.toContain(top[1]);
  const remainder = [top[2]!, top[1]!, top[0]!];
  const order = remainder.map(id => state.pendingChoice!.options.find(o => String(o.value) === id)!.id);
  expect(state.pendingChoice!.options).toHaveLength(3);
  state = applyChoices(state, "runner", order);
  expect(state.runner.stack.slice(-3)).toEqual(remainder);
  expect(state.pendingChoice).toBeUndefined();
  const native = state.eventLog.slice(before);
  const replay = replayEvents(initial,native);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  for (const side of ["runner","corp","observer"] as const) {
    const ui = presentation(listPublicCardViews(),locale,side);
    const events = side === "observer" ? native.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))) : getPlayerView(state,side).publicEvents.slice(-native.length);
    const replayPublic = side === "observer" ? replay.state.eventLog.slice(-native.length).map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))) : getPlayerView(replay.state,side).publicEvents.slice(-native.length);
    expect(replayPublic).toEqual(events);
    const [opened,selected,ordered] = events;
    const p = selected!.publicPayload;
    expect(p).toMatchObject({takenCardCount:1, publicRevealDefinitionIds:"668",paidCredits:0,shufflePerformed:false,stackRemainderCount:3});
    expect(ordered!.publicPayload).toMatchObject({stackRemainderCount:3,shufflePerformed:false});
    for (const id of remainder) expect(JSON.stringify(events.map(e=>e.publicPayload))).not.toContain(JSON.stringify(id));
    const card = ui.cardPresentationsById[668]!.title;
    const found = ui.translate("details.stackInspectionAdded",{cards:card,count:1});
    const payment = ui.translate("resultList.paid",{amount:0});
    const bottom = ui.translate("details.stackInspectionBottomDone",{count:3});
    expect(ui.show(opened!).resultLines?.map(r=>r.text)).toContain(ui.translate("resultList.inspectionLooked",{count:4}));
    expect(ui.show(selected!).resultLines?.map(r=>r.text)).toEqual(expect.arrayContaining([found,payment]));
    expect(ui.show(ordered!).resultLines?.map(r=>r.text)).toContain(bottom);
    const exactOnce = (s:string, value:string) => expect(s.split(value)).toHaveLength(2);
    for (const mode of ["simple","full"] as const) {
      for (const history of [events,events.slice(1)]) {
        const rendered = ui.render(history,mode);
        exactOnce(rendered,found); exactOnce(rendered,payment); exactOnce(rendered,bottom);
        expect(rendered).not.toContain(ui.translate("details.searchShuffled"));
        for (const id of [591,227]) expect(rendered).not.toContain(ui.cardPresentationsById[id]!.title);
        for (const id of top) expect(rendered).not.toContain(`card_${id}`);
      }
      // Controlled gap: the missing selection is not reconstructed from the remaining events.
      const gap = ui.render([opened!,ordered!],mode);
      exactOnce(gap,bottom);
      expect(gap).not.toContain(found);
    }
    // Synthetic presentation catalog without the required found-card title; no rule change.
    const missing = {...ui.cardPresentationsById,668:{title:"",displayTitle:""}};
    const diagnosis = chronicleSequencePresentation(events,missing,locale);
    expect(diagnosis.diagnostics.some(d=>d.eventId===selected!.eventId && d.code==="invalid_receipt")).toBe(true);
    const single = formatChronicleEvent(selected!,side,{translate:ui.translate,cardPresentationsById:missing});
    expect(single.diagnostic).toBe("stack-inspection-invalid");
    expect(single.resultLines?.some(r=>r.text===found)).not.toBe(true);
    const missingPanel = plain(renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={missing}
          cardLanguage={locale} displayMode="text-card" detailMode="simple" onFocusCard={()=>{}} />
      </IntlProvider>,
    ));
    expect(missingPanel).not.toContain(found);
  }
});
