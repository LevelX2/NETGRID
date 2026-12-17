import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  thaneFixture,
  thaneId,
  handDefinitions,
} from "../../../tests/cards/thane-kent/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "gedruckte Kosten", "danach"],
  ["en", en, "printed cost", "leaving"],
  ["fr", fr, "coût imprimé", "lui reste"],
] as const)(
  "presents the actual discarded card, price, rounded reward and zero branch (%s)",
  (locale, messages, cost, end) => {
    const f = thaneFixture({ seed: `thane-web-${locale}` });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const runner = getPlayerView(f.state, "runner");
    for (const [key, amount] of [
      ["odd", 3],
      ["nonhardware", 0],
    ] as const) {
      const id = f.hand[key];
      const offer = runner.legalActions.find(
        (a) => a.payload?.salvageDiscardId === id,
      )!;
      const title = cards[handDefinitions[key]]!.title;
      const label = boardCardActionLabel(runner, offer, cards, locale);
      expect(label).toContain(title);
      expect(label).toContain(String(amount));
      const next = apply(
        f.state,
        "runner",
        (a) => a.actionId === offer.actionId,
      );
      for (const side of ["runner", "corp"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(next, side).publicEvents.slice(-1)}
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
        for (const phrase of [
          cards[thaneId]!.title,
          title,
          cost,
          end,
          "5",
          String(amount),
        ])
          expect(plain).toContain(phrase);
        expect(html).not.toContain(f.hand.duplicate);
      }
    }
  },
);
