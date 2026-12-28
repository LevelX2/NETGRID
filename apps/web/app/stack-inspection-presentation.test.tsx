import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { presentation } from "../test-utils/chronicle-run-start";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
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
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { cardChoiceOrderBadge } from "../features/actions/card-choice-order-badge";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

import { cardSpec as pico } from "../../../packages/cards/src/specs/maintenance-window/mw_r67_pico-t-5-component-tester.card-spec";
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
});

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) => [
    { locale, costPerTaken: 0, maxTaken: 1 },
    { locale, costPerTaken: 2, maxTaken: 2 },
  ]),
)(
  "presents native and numbered choices and chronology in $locale at price $costPerTaken, cap $maxTaken",
  ({ locale, costPerTaken, maxTaken }) => {
    const original = registry.cardImplementationForDefinitionId;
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
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(before);
        const titles = events.map(
          (e) =>
            formatChronicleEvent(e, side, {
              translate,
              cardPresentationsById: presentations,
            }).title,
        );
        expect(titles).toHaveLength(mode === "empty" ? 1 : 3);
        for (const title of titles)
          expect(title).toContain(presentations[1236]!.title);
        if (mode === "empty")
          expect(titles[0]).toMatch(
            /Stack war leer|stack was empty|pile était vide/,
          );
        else
          expect(titles[0]).toContain(
            {
              de: `${inspected} Stackkarten`,
              en: `${inspected} cards`,
              fr: `${inspected} premières cartes`,
            }[locale],
          );
        if (mode !== "empty") {
          const rest = mode === "take" ? inspected - maxTaken : inspected;
          expect(titles[2]!.replace(presentations[1236]!.title, "")).toMatch(
            new RegExp(`\\b${rest}\\b`),
          );
          if (mode === "take") {
            expect(events[1]!.publicPayload.paidCredits).toBe(
              costPerTaken * maxTaken,
            );
            expect(titles[1]).toContain(
              translate("details.stackInspectionTaken", {
                subject: translate(
                  side === "runner" ? "actor.you" : "actor.runner",
                ),
                source: presentations[1236]!.title,
                cards: shownCards,
                count: maxTaken,
                paid: costPerTaken * maxTaken,
              }),
            );
          }
        }
        // Synthetic exchange at one step of the real three-event inspection.
        if (mode === "take" && !costPerTaken) {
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
        const render = (length: number, detailMode: "simple" | "full") => {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events.slice(0, length)}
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
          expect(chronicleEventProjectionPlan(events.slice(0, length)).suppressedEventIds.size).toBe(length - 1);
          const rendered = plain(html);
          for (const id of [591, 227, 381])
            expect(rendered).not.toContain(presentations[id]!.title);
          expect(rendered).not.toMatch(
            /Auswahl aufgelöst|Choice resolved|Choix résolu/,
          );
          const title = html.match(/<strong>([\s\S]*?)<\/strong>/)![1]!;
          const taken = mode === "take" && length > 1 ? maxTaken : 0;
          const shownTitle = plain(title);
          for (const id of [668, 1236].slice(0, taken))
            expect(shownTitle).toContain(presentations[id]!.title);
          if (!taken) expect(shownTitle).not.toContain(presentations[668]!.title);
          return plain(title);
        };
        for (const detailMode of ["simple", "full"] as const) {
          expect(render(1, detailMode)).toBe(titles[0]);
          if (mode === "empty") continue;
          const count = mode === "take" ? maxTaken : 0;
          const result = count
            ? translate("details.stackInspectionAdded", {
                cards: shownCards,
                count,
              })
            : translate("details.stackInspectionSkipped");
          const paid = count * costPerTaken;
          const payment = paid
            ? " " + translate("effect.creditsPaidChip", { amount: paid }) + "."
            : "";
          const cost = translate("details.installCost", { total: 0 });
          expect(titles[0]!.endsWith(" " + cost)).toBe(true);
          const opening = titles[0]!.slice(0, -cost.length - 1);
          const summary = `${opening} ${result}${payment}`;
          const remaining = { count: inspected - count };
          expect(render(2, detailMode)).toBe(
            summary +
              " " +
              translate("details.stackInspectionOrderPending", remaining) + " " + cost,
          );
          expect(render(3, detailMode)).toBe(
            summary +
              " " +
              translate("details.stackInspectionBottomDone", remaining) + " " + cost,
          );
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
      const item = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate).find((i) => i.id === `${event.eventId}:effect:${effect.effectId}`)!;
      expect(item.title).toBe(
        translate("details.stackInspectionOpened", {
          subject: translate(side === "runner" ? "actor.you" : "actor.runner"),
          source: presentations[1236]!.title,
          count: inspected,
        }),
      );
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
      const grouped = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, { omitTurnActorPrefix: true }).find((entry) => entry.id === item.id)!;
      expect(grouped.title).toContain(presentations[1236]!.title);
      expect(grouped.title).toContain(String(inspected));
      expect(html).toContain(grouped.title);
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
      expect(
        chronicleEventProjectionPlan([previous, mismatched]).suppressedEventIds
          .size,
      ).toBe(0);
    }
    expect(
      chronicleEventProjectionPlan([
        previous,
        {
          ...next,
          stateVersionBefore: previous.stateVersionBefore,
        },
      ]).suppressedEventIds.size,
    ).toBe(0);
  }
});
