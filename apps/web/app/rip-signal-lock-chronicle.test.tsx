import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  signalLock,
  signalLockEncounter,
} from "../../../tests/cards/signal-lock/fixture";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/gu, " ")
    .replace(/&amp;/gu, "&")
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1");
it.each([
  ["de", de, "ICE – Sentry / RIP"],
  ["en", en, "ICE – Sentry / RIP"],
  ["fr", fr, "Glace – Sentinelle / RIP"],
] as const)(
  "shows per-marker rule, actual payment and no access in %s",
  (locale, messages, line) => {
    const { encounter } = signalLockEncounter({
      amount: 2,
      credits: 5,
      inner: true,
    });
    const broken = apply(
      encounter,
      "runner",
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
    );
    const passed = apply(broken, "runner", (a) => a.type === "continue_run");
    const stopped = apply(passed, "runner", (a) => a.type === "jack_out");
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const card = titles[signalLock]!;
    const classify = createTranslator({
      locale,
      messages,
      namespace: "Cards.classification",
    });
    expect(
      formatCardTypeLine(
        { type: card.cardType, subtypes: card.subtypes },
        classify,
        locale,
      ),
    ).toBe(line);
    const view = getPlayerView(passed, "runner");
    for (const offerView of [view, buildMatchPlayerOffer(view)]) {
      const offer = offerView.legalActions.find((a) => a.type === "jack_out")!;
      expect(offer.costs).toEqual([{ credits: 3 }]);
      expect(boardCardActionLabel(offerView, offer, titles, locale)).toContain(
        "3",
      );
    }
    expect(stopped.runner.credits).toBe(0);
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    for (const side of ["runner", "corp"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(stopped, side).publicEvents.slice(-3)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(plain(html)).toContain(
        details("ripRunJackOutCost", { source: card.title, amount: 1 }).replace(
          /\s+([:.;])/gu,
          "$1",
        ),
      );
      expect(plain(html)).toContain(
        details("jackOutPaidNoAccess", {
          server: locale === "de" ? "F&E" : locale === "fr" ? "R&D" : "R&D",
          amount: 3,
        }).replace(/\s+([:.;])/gu, "$1"),
      );
    }
  },
);
