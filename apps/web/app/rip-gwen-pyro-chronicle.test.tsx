import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { gwenFixture, gwenPyro } from "../../../tests/cards/gwen-pyro/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "zusätzlich", "verdeckt"],
  ["en", en, "2 extra", "face down"],
  ["fr", fr, "supplémentaires", "face cachée"],
] as const)(
  "records an attributed extra payment alongside the actual Operation in %s",
  (locale, messages, cost, operation) => {
    const f = gwenFixture();
    const sold = apply(
      f.state,
      "corp",
      (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 2,
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(sold, side).publicEvents.slice(-1)}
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
      expect(plain).toContain(cards[gwenPyro]!.title);
      expect(plain).toContain(cost);
      expect(plain).toContain(operation);
    }
  },
);
