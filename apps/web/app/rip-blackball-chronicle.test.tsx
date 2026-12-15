import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  blackballFixture,
  blackball,
} from "../../../tests/cards/blackball/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "auf die Hand des Runners zurück"],
  ["en", en, "Runner’s hand"],
  ["fr", fr, "main du Runner"],
] as const)(
  "reports public start income and paid return for both sides in %s",
  (locale, messages, returned) => {
    const f = blackballFixture();
    const gone = apply(
      f.state,
      "corp",
      (a) => a.source === f.blackballId && a.type === "trigger_ability",
    );
    f.state.corp.clicks = 0;
    const paid = apply(f.state, "corp", (a) => a.type === "end_turn");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const)
      for (const [state, amount] of [
        [gone, 5],
        [paid, 2],
      ] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(state, side).publicEvents.slice(-1)}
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
        expect(plain).toContain(cards[blackball]!.title);
        expect(plain).toMatch(new RegExp(`\\b${amount}\\b`, "u"));
        if (amount === 5) expect(plain).toContain(returned);
      }
  },
);
