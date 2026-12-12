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
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { cardChoiceOrderBadge } from "../features/actions/card-choice-order-badge";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const plain = (s: string) =>
  accessibleCreditMarkup(s)
    .replace(/<[^>]*>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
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
      let { state, sourceId } = stackInspectionFixture();
      const top = inspectedStack(state, [591, 602, 227, 1236, 381]);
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
        state = applyChoices(
          state,
          "runner",
          mode === "take"
            ? [top[1], top[3]].slice(0, maxTaken).map((id) => `card_${id}`)
            : [],
        );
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
          expect(cardChoiceOrderBadge(choice, index, choiceTranslate)).toEqual({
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
        expect(titles[0]).toContain(mode === "empty" ? "0" : "5");
        if (mode !== "empty") {
          expect(titles[2]).toContain(
            String(mode === "take" ? 5 - maxTaken : 5),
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
                cards: [602, 1236]
                  .slice(0, maxTaken)
                  .map((id) => presentations[id]!.title)
                  .join(", "),
                count: maxTaken,
                paid: costPerTaken * maxTaken,
              }),
            );
          }
        }
        const rendered = plain(
          renderToStaticMarkup(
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
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
        for (const title of titles) expect(rendered).toContain(title);
        for (const id of [591, 227, 381])
          expect(rendered).not.toContain(presentations[id]!.title);
        expect(rendered).not.toMatch(
          /Auswahl aufgelöst|Choice resolved|Choix résolu/,
        );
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
    state = toRunnerTurn(apply(state, "runner", (a) => a.type === "end_turn"));
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(event.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "look_top_stack_take_matching",
          side: "runner",
          sourceDefinitionId: 1236,
          amount: 5,
        }),
      );
      const effect = event.publicPayload.resolvedEffects!.find(
        (e) => e.kind === "look_top_stack_take_matching",
      )!;
      const item = formatChronicleEffectItems(
        event,
        side,
        presentations,
        translate,
      ).find((i) => i.id === `${event.eventId}:effect:${effect.effectId}`)!;
      expect(item.title).toBe(
        translate("details.stackInspectionOpened", {
          subject: translate(side === "runner" ? "actor.you" : "actor.runner"),
          source: presentations[1236]!.title,
          count: 5,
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
      expect(html).toContain(item.title);
      for (const id of [591, 602, 227, 381])
        expect(html).not.toContain(presentations[id]!.title);
    }
  },
);
