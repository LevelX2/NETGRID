import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { redirectorEncounter } from "../../../tests/cards/redirector/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Subroutine 1 brechen"],
  ["en", en, "Break subroutine 1"],
  ["fr", fr, "Neutraliser la routine 1"],
] as const)(
  "shows quotes and public Stealth payments for wall and sentry in %s",
  (locale, messages, expectedButton) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [family, bits] of [
      ["wall", 3],
      ["sentry", 6],
    ] as const) {
      const f = redirectorEncounter(family, bits);
      let s = f.encounter;
      for (let i = 0; i < f.spec.strength; i++)
        s = apply(
          s,
          "runner",
          (a) => a.type === "pump_breaker" && a.source === f.breaker,
        );
      const offer = getPlayerView(s, "runner").legalActions.find(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      )!;
      expect(actionButtonLabel(offer, cards, locale).toLowerCase()).toContain(
        expectedButton.toLowerCase(),
      );
      expect(offer.costs).toEqual([{ credits: f.spec.breakPrice }]);
      s = apply(s, "runner", (a) => a.actionId === offer.actionId);
      const payingDefinitionId = family === "wall" ? 223 : 247;
      for (const side of ["corp", "runner"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-2)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        for (const word of [
          cards[1192]!.title,
          cards[f.spec.definitionId]!.title,
          cards[payingDefinitionId]!.title,
        ])
          expect(html).toContain(word);
        expect(html).toContain(`data-credit-amount="${f.spec.breakPrice}"`);
      }
    }
  },
);
