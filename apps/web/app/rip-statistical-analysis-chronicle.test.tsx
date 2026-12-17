import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  statisticalAnalysis,
  statisticalFixture,
} from "../../../tests/cards/statistical-analysis/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceUsesOrderedSelection } from "./action-board/card-choice";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "gewählter Reihenfolge"],
  ["en", en, "chosen order"],
  ["fr", fr, "ordre choisi"],
] as const)(
  "orders the private menu and shows only public draw and placement counts in %s",
  (locale, messages, order) => {
    const f = statisticalFixture();
    const s = apply(
      f.state,
      "corp",
      (a) => a.source === f.analysis && a.type === "play_operation",
    );
    const view = getPlayerView(s, "corp");
    expect(cardChoiceUsesOrderedSelection(view.pendingChoice!)).toBe(true);
    expect(view.pendingChoice?.deckTopOrderPresentation?.deck).toBe("rd");
    const finished = applyChoices(s, "corp", [
      `card_${f.one}`,
      `card_${f.two}`,
    ]);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(finished, side).publicEvents.slice(-2);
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
      expect(plain).toContain(cards[statisticalAnalysis]!.title);
      expect(plain).toContain(order);
      expect(plain).toMatch(/\b2\b/u);
      expect(plain).toMatch(/\b3\b/u);
      expect(plain).not.toContain(cards[1140]!.title);
    }
  },
);
