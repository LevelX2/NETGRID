import { expectDirectDecision, expectIndependentPlacement } from "../test-utils/chronicle-direct";
import { createTranslator } from "use-intl/core";
import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  fixture,
  play,
  distribute,
  CARD,
  AGENDA,
  BANK,
  apply,
  offered,
} from "../../../tests/maintenance-window/parallel-sign-off/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { actionPresentationText } from "../i18n/action-presentation";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders both allocations, choice opening and exact public results in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" });
    for (const publicBank of [false, true]) {
      const f = fixture();
      if (publicBank)
        f.state = apply(
          f.state,
          offered(
            f.state,
            "corp",
            (a) => a.type === "rez_card" && a.source === f.second,
          ),
        );
      const start = f.state.eventLog.length;
      const opened = play(f.state, f.source);
      const native = getPlayerView(opened, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        expect(choice.sourceCardDefinitionId).toBe(CARD);
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, cards, view),
        );
        expect(new Set(labels).size).toBe(2);
        for (const option of choice.options) {
          const placements = option.metadata?.placements ?? [];
          const first = placements.find((p) => p.serverId === "r1")!;
          const second = placements.find((p) => p.serverId === "r2")!;
          expect(first.definitionId).toBe(AGENDA);
          expect(second.definitionId).toBe(BANK);
          expect(first.amount + second.amount).toBe(3);
          const target = (definitionId: number, position: number) => `${cards[definitionId]!.title} (${locale === "fr" ? "Serveur distant" : "Remote"} ${position} · 1)`;
          const expected = actionPresentationText(locale, "choicePlaceAdvancementCountersSplit", {
            firstAmount: first.amount,
            firstTarget: target(AGENDA,1),
            secondAmount: second.amount,
            secondTarget: target(BANK,2),
          });
          expect(choiceOptionPresentationLabel(choice, option, locale, cards, view)).toBe(expected);
        }
        for (const label of labels) {
          expect(label).toContain(cards[AGENDA]!.title);
          expect(label).toContain(cards[BANK]!.title);
          expect(label).toContain(
            locale === "fr" ? "Serveur distant 1" : "Remote 1",
          );
          expect(label).toContain(
            locale === "fr" ? "Serveur distant 2" : "Remote 2",
          );
        }
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
            onError={(e) => {
              throw e;
            }}
          >
            <CatalogCardPresentationsProvider value={cards}>
              <CardImagePreferenceContext.Provider
                value={{
                  cardImageSourcePreference: "netgrid",
                  cardLanguage: locale,
                  showSetBadges: false,
                }}
              >
                <CardChoicePanel
                  choice={choice}
                  action={
                    view.legalActions.find((a) => a.type === "resolve_choice")!
                  }
                  view={view}
                  disabled={false}
                  highlighted={false}
                  enrichCard={(card) => card}
                  onChoiceOptions={() => {}}
                />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        expect(html).toContain(cards[CARD]!.title);
        expect(html).toContain(cards[AGENDA]!.title);
        expect(html).toContain(cards[BANK]!.title);
        expect(html).toContain(
          locale === "fr" ? "Serveur distant 2" : "Remote 2",
        );
      }
      for (const firstAmount of [1, 2]) {
        const done = distribute(opened, f.first, f.second, firstAmount);
        expect(opened.cardInstances[f.first]!.advancementCounters).toBe(f.state.cardInstances[f.first]!.advancementCounters);
        expect(opened.cardInstances[f.second]!.advancementCounters).toBe(f.state.cardInstances[f.second]!.advancementCounters);
        expect(done.cardInstances[f.first]!.advancementCounters - opened.cardInstances[f.first]!.advancementCounters).toBe(firstAmount);
        expect(done.cardInstances[f.second]!.advancementCounters - opened.cardInstances[f.second]!.advancementCounters).toBe(3 - firstAmount);
        for (const snapshot of [opened, done])
          for (const side of ["corp", "runner"] as const) {
            const events = getPlayerView(snapshot, side).publicEvents.slice(
              start,
            );
            if (locale === "de") {
              expectDirectDecision(events.at(-1)!, side, cards);
              if (snapshot === done) expectIndependentPlacement(events.at(-1)!, side, cards, 721);
            }
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
                onError={(e) => {
                  throw e;
                }}
              >
                <ChroniclePanel
                  events={events}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={cards}
                  displayMode="text-card"
                  detailMode="simple"
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const text = markupText(html);
            expect(text).toContain(cards[CARD]!.title);
            expect(text).not.toContain(cards[AGENDA]!.title);
            expect(text).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
            );
            if (snapshot === opened) {
              expect(text).toMatch(/Verteilung|distribute|répartition/);
            } else {
              expect(text).toContain(
                locale === "fr" ? "Serveur distant 1" : "Remote 1",
              );
              expect(text).toContain(
                locale === "fr" ? "Serveur distant 2" : "Remote 2",
              );
              for (const [amount, position, card] of [
                [firstAmount, 1, t("details.advancementHiddenTarget")],
                [3-firstAmount, 2, publicBank ? cards[BANK]!.title : t("details.advancementHiddenTarget")],
              ] as const) {
                expect(text).toContain(t("details.advancementPlacement", { amount, card, server: locale === "fr" ? `Serveur distant ${position}` : `Remote ${position}`, position: 1 }));
              }
              expect(text.includes(cards[BANK]!.title)).toBe(publicBank);
            }
            expect(html).not.toContain(f.first);
            expect(html).not.toContain(f.second);
          }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "preserves the generic optional zero-marker result in %s",
  (locale) => {
    const f = fixture();
    f.state.cardInstances[f.source]!.definitionId = 517;
    const opened = play(f.state, f.source);
    const completed = apply(
      opened,
      offered(opened, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: ["placement_none"],
      },
    );
    expect(completed.cardInstances[f.first]!.advancementCounters).toBe(0);
    expect(completed.cardInstances[f.second]!.advancementCounters).toBe(0);
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
          onError={(e) => {
            throw e;
          }}
        >
          <ChroniclePanel
            events={getPlayerView(completed, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={{ 517: { title: "Team Restructuring" } }}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toMatch(
        /keine Entwicklungsmarker|no advancement counters|aucun pion avancement/i,
      );
    }
  },
);
