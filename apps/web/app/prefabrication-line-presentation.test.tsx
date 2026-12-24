import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  fixture,
  advance,
  choose,
  apply,
  offered,
  CARD,
  BANK,
} from "../../../tests/maintenance-window/prefabrication-line/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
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
  "renders payment, decline and the native chronicle from both sides in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const publicTarget of [false, true]) {
      const f = fixture(2, BANK);
      if (publicTarget)
        f.state = apply(
          f.state,
          offered(
            f.state,
            "corp",
            (a) => a.type === "rez_card" && a.source === f.target,
          ),
        );
      const start = f.state.eventLog.length;
      const beforeCredits = f.state.corp.credits;
      const beforeCounters = f.state.cardInstances[f.target]!.advancementCounters;
      const beforeClicks = f.state.corp.clicks;
      const opened = advance(f.state, f.target);
      const native = getPlayerView(opened, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toMatch(
          /Entwicklungsmarker|advancement counters|développement/,
        );
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, cards, view),
        );
        expect(new Set(labels).size).toBe(2);
        for (const label of labels) {
          expect(label).toContain(cards[BANK]!.title);
          expect(label).toMatch(/Position 1|position 1/);
          expect(label).toContain(
            locale === "fr" ? "Serveur distant 1" : "Remote 1",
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
        expect(html).toContain(cards[BANK]!.title);
        expect(html).toMatch(
          /Entwicklungsmarker|advancement counters|développement/,
        );
      }
      const paid = choose(opened, "pay"),
        done = choose(paid, "decline");
      expect(opened.corp.credits).toBe(beforeCredits - 1);
      expect(opened.corp.clicks).toBe(beforeClicks - 1);
      expect(opened.cardInstances[f.target]!.advancementCounters).toBe(beforeCounters + 1);
      expect(paid.corp.credits).toBe(beforeCredits - 3);
      expect(paid.cardInstances[f.target]!.advancementCounters).toBe(beforeCounters + 2);
      expect(done.corp.credits).toBe(paid.corp.credits);
      expect(done.cardInstances[f.target]!.advancementCounters).toBe(beforeCounters + 2);
      expect(done.pendingChoice).toBeUndefined();
      for (const snapshot of [opened, paid, done])
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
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
          const text = accessibleCreditText(html);
          expect(text).toContain(cards[CARD]!.title);
          expect(text).toContain(
            locale === "fr" ? "Serveur distant 1" : "Remote 1",
          );
          expect(text.includes(cards[BANK]!.title)).toBe(publicTarget);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          const outcomes = events.flatMap((e) => Array.isArray(e.publicPayload.normalAdvanceOutcomes) ? e.publicPayload.normalAdvanceOutcomes : []);
          const paidOutcomes = outcomes.filter((o) => o.status === "paid");
          if (snapshot !== opened) {
            expect(paidOutcomes.some((o) => o.sourceDefinitionId === CARD && o.paidCredits === 2)).toBe(true);
          } else expect(paidOutcomes).toHaveLength(0);
          if (snapshot !== done) expect(text).toMatch(/wählt|chooses|choisit/);
          if (snapshot !== opened) {
            expect(text).toContain("+2");
            expect(text).toMatch(/3 Credits|3 credits|3 crédits/);
          }
          if (snapshot === done) {
            expect(text).not.toMatch(/wählt|chooses|choisit/);
            expect(text).toMatch(/verzichtet|Declined|refusés/);
          }
          expect(html).not.toContain(f.target);
        }
    }
  },
);
