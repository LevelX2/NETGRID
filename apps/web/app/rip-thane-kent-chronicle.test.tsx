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
import { markupText } from "../test-utils/markup";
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
      expect(offer.payload?.salvageDiscardPrintedPrice).toBe(5);
      expect(offer.payload?.salvageRewardCredits).toBe(amount);
      expect(label).toMatch(new RegExp(`\\b${amount}\\b`, "u"));
      const next = apply(
        f.state,
        "runner",
        (a) => a.actionId === offer.actionId,
      );
      expect(next.runner.heap).toContain(id);
      expect(next.runner.grip).not.toContain(id);
      expect(next.runner.grip).toContain(f.hand.duplicate);
      expect(next.runner.credits - f.state.runner.credits).toBe(amount);
      for (const side of ["runner", "corp"] as const) {
        const publicPayload = getPlayerView(next, side).publicEvents.at(
          -1,
        )?.publicPayload;
        expect(publicPayload?.salvageDiscardDefinitionId).toBe(
          handDefinitions[key],
        );
        expect(publicPayload?.salvageDiscardPrintedPrice).toBe(5);
        expect(publicPayload?.salvageRewardCredits).toBe(amount);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(next, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const plain = markupText(html).replace(/\s+/gu, " ");
        const template = messages.Chronicle.details.runnerHardwareSalvage;
        const priceToGain = template.split("{price}")[1]!.split("{gain}")[0]!;
        const receipt = "5" + priceToGain + amount;
        expect(plain).toContain(receipt);
        expect(
          plain.charAt(plain.indexOf(receipt) + receipt.length),
        ).not.toMatch(/\d/u);
        for (const phrase of [cards[thaneId]!.title, title, cost, end])
          expect(plain).toContain(phrase);
        expect(html).not.toContain(f.hand.duplicate);
      }
    }
  },
);
