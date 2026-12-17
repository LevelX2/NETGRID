import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  wutech,
  wutechEncounter,
} from "../../../tests/cards/wutech-memory-prototype/fixture";
import { icepick } from "../../../tests/cards/icepick-prototype/fixture";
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
  "shows public cause and actual self-trash in %s",
  (locale, messages, word) => {
    const f = wutechEncounter();
    const s = apply(
      f.encounter,
      "runner",
      (a) =>
        a.source === f.breaker &&
        a.type === "break_subroutine" &&
        a.payload?.subroutineIndex === 1,
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-1);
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
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(plain).toContain(cards[wutech]!.title);
      expect(plain).toContain(cards[icepick]!.title);
      expect(plain).toContain(word);
    }
  },
);
