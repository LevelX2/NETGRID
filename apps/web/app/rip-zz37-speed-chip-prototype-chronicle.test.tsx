import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  zz37,
  zz37Encounter,
} from "../../../tests/cards/zz37-speed-chip-prototype/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "Spiel verlassen"],
  ["en", en, "left play"],
  ["fr", fr, "quitté le jeu"],
] as const)(
  "shows exact public chip payment and eventual loss from both views in %s",
  (locale, messages, departure) => {
    const paid = zz37Encounter();
    const lost = zz37Encounter({ returning: true, pair: true });
    const resolve = (f: typeof paid) =>
      apply(
        f.encounter,
        "runner",
        (a) =>
          a.source === f.breaker &&
          a.type === "break_subroutine" &&
          a.payload?.subroutineIndex === 1,
      );
    const paidState = resolve(paid),
      lostState = resolve(lost);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof paidState) => {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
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
        return html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      };
      const shown = render(paidState);
      const shownLoss = render(lostState);
      expect(shown).toContain(cards[zz37]!.title);
      expect(shown).toMatch(/\b1\b/u);
      expect(shownLoss).toContain(cards[zz37]!.title);
      expect(shownLoss).toContain(departure);
    }
  },
);
