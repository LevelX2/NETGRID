import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  run,
  choose,
  CARD,
} from "../../../tests/maintenance-window/anika-pell/fixture";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders real local payouts, replacement and hidden-source silence in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const mode of ["copies", "hidden", "replacement"] as const) {
      const f = fixture(2, mode !== "hidden", mode === "replacement");
      let state = run(f.state);
      const start = f.state.eventLog.length;
      if (mode === "replacement") {
        const choice = getPlayerView(state, "corp").pendingChoice!;
        expect(choice.options.map((o) => o.metadata?.amount)).toEqual([
          0, 1, 2,
        ]);
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, presentations),
        );
        expect(new Set(labels).size).toBe(3);
        expect(
          labels.every(
            (label) => label.length > 0 && !/undefined|NaN/.test(label),
          ),
        ).toBe(true);
        expect(labels[1]).toContain("1");
        expect(labels[2]).toContain("2");
        state = choose(state, "redirect_1");
        state = choose(state, "redirect_0");
      }
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => e.stateVersionAfter > f.state.stateVersion,
        );
        const render = (shownEvents: typeof events) =>
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={shownEvents}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
        const html = render(events);
        const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        if (mode === "hidden")
          expect(text).not.toContain(presentations[CARD]!.title);
        else {
          expect(text).toContain(presentations[CARD]!.title);
          expect(text).toContain("HQ");
          expect(html).toContain('data-credit-amount="2"');
        }
        if (mode === "replacement") {
          const opening = events.find(
            (e) =>
              e.publicPayload.creditGainReplacement?.opened &&
              !e.publicPayload.creditGainReplacement.resolved,
          )!;
          expect(opening.publicPayload.actor).toBe("runner");
          expect(
            accessibleCreditMarkup(render([opening])).replace(/<[^>]*>/g, ""),
          ).toContain(
            messages[locale].Chronicle.side.corp +
              (locale === "fr"
                ? " : Choisit"
                : locale === "de"
                  ? ": Wählt"
                  : ": Choosing"),
          );
        }
        if (mode === "copies")
          expect(
            state.eventLog
              .slice(start)
              .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
              .filter(
                (e) =>
                  e.kind === "gain_credits" && e.sourceDefinitionId === CARD,
              ),
          ).toHaveLength(2);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
    }
  },
);
