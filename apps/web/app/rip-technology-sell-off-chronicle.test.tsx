import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  sellOffFixture,
  technologySellOff,
} from "../../../tests/cards/technology-sell-off/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "verdeckt"],
  ["en", en, "face down"],
  ["fr", fr, "face cachée"],
] as const)(
  "localizes count and credit offer and hides discarded cards for both viewers in %s",
  (locale, messages, hidden) => {
    const f = sellOffFixture(5);
    const offer = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 3,
    )!;
    expect(
      boardCardActionLabel(
        getPlayerView(f.state, "corp"),
        offer,
        undefined,
        locale,
      ),
    ).toContain(hidden);
    const s = apply(f.state, "corp", (a) => a.actionId === offer.actionId);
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
      expect(plain).toContain(cards[technologySellOff]!.title);
      expect(plain).toContain(hidden);
      expect(plain).toMatch(/\b3\b/u);
      expect(plain).toMatch(/\b6\b/u);
      for (const id of f.before.slice(0, 3)) expect(html).not.toContain(id);
    }
  },
);
