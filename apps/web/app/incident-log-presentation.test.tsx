import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  CARD,
  ready,
  play,
  operation,
  choose,
  finishTrace,
} from "../../../tests/maintenance-window/incident-log/fixture";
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
import { cardSpec as incident } from "../../../packages/cards/src/specs/maintenance-window/mw_c728_incident-log.card-spec";
const messages = { de, en, fr };
const effects = incident.engine.abilities[0]!.effects;
const income = effects.find((effect) => effect.kind === "gain_credits")!.amount;
const strength = effects.find((effect) => effect.kind === "trace")!.traceLimit;

it.each(["de", "en", "fr"] as const)(
  "renders optional choices, income, decline and trace outcomes in %s for both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const initial = ready().state,
      start = initial.eventLog.length;
    const source = operation(initial)!.source;
    const opened = play(initial);
    expect(opened.corp.credits).toBe(initial.corp.credits + 2);
    expect(opened.corp.clicks).toBe(initial.corp.clicks - 1);
    expect(opened.corp.archives).toContain(source);
    expect(opened.trace).toBeUndefined();
    const native = getPlayerView(opened, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      const labels = choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, cards, view),
      );
      expect(labels[0]).toContain(String(strength));
      expect(labels[1]).toMatch(/verzichten|Decline|Renoncer/);
      expect(choicePromptPresentationLabel(choice, locale)).toMatch(
        /Gebote|Bids|mises/,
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
      expect(html).toContain(labels[0]!);
      expect(html).toContain(labels[1]!);
    }
    for (const mode of [
      "opened",
      "declined",
      "started",
      "success",
      "failure",
    ] as const) {
      const input = structuredClone(opened);
      if (mode === "failure") input.runner.credits = strength;
      const state =
        mode === "opened"
          ? input
          : mode === "declined"
            ? choose(input, "decline")
            : mode === "started"
              ? choose(input, "trace")
              : finishTrace(
                  choose(input, "trace"),
                  0,
                  mode === "failure" ? strength : 0,
                );
      expect(state.corp.credits).toBe(initial.corp.credits + 2);
      expect(state.runner.tags).toBe(initial.runner.tags + (mode === "success" ? 1 : 0));
      expect(state.runner.credits).toBe(mode === "failure" ? 0 : input.runner.credits);
      if (mode === "started") expect(state.trace?.traceLimit).toBe(3);
      if (mode === "success" || mode === "failure" || mode === "declined")
        expect(state.trace).toBeUndefined();
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(start);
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
        const incomeLabel = {
          de: `${income} Credits`,
          en: `${income} credits`,
          fr: `${income} crédits`,
        }[locale];
        expect(markupAttributes(html, "span", "data-credit-amount")).toContain(String(income));
        expect(html).toContain(`aria-label="${incomeLabel}"`);
        expect(text).toContain(
          {
            de: `${incomeLabel} erhalten`,
            en: `gained ${incomeLabel}`,
            fr: `${incomeLabel} reçus`,
          }[locale],
        );
        expect(text).toContain(
          {
            de: `freiwilligen Trace ${strength}`,
            en: `optional Trace ${strength}`,
            fr: `traque facultative de force ${strength}`,
          }[locale],
        );
        if (mode === "declined")
          expect(text).toMatch(/verzichtet|declined|renonce/i);
        if (mode === "started")
          expect(text).toMatch(/gestartet|started|lancée/i);
        if (mode === "success") expect(text).toMatch(/1.*(Tag|tag|balise)/);
        if (mode === "failure")
          expect(text).toMatch(/abgewehrt|unsuccessful|contrée/i);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
        for (const id of initial.corp.rd.slice(0, 3)) {
          expect(html).not.toContain(id);
          expect(JSON.stringify(events)).not.toContain(id);
        }
      }
    }
  },
);
