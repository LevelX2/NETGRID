import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  adaptekt,
  adaptektFixture,
  tycho,
} from "../../../tests/cards/adaptekt-2100/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "senkte"],
  ["en", en, "reduced"],
  ["fr", fr, "réduit"],
] as const)(
  "shows source, receiver, actual payment and savings in %s",
  (locale, messages, word) => {
    const f = adaptektFixture();
    const prep = apply(
      f.state,
      "runner",
      (a) => a.source === f.deck && a.type === "install_card",
    );
    const s = apply(
      prep,
      "runner",
      (a) => a.source === f.targets[0] && a.type === "install_card",
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-2);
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
      expect(plain).toContain(cards[adaptekt]!.title);
      expect(plain).toContain(cards[tycho]!.title);
      expect(plain).toContain(word);
      expect(plain).toMatch(/\b2\b/u);
      expect(plain).toMatch(/\b3\b/u);
    }
  },
);
