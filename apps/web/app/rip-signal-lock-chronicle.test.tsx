import { accessibleCreditText } from "../test-utils/markup";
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
  accessibleCreditText(html)
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1");
it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows per-marker rule, actual payment and no access in %s",
  (locale, messages) => {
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
    const typeLine = formatCardTypeLine(
      { type: card.cardType, subtypes: card.subtypes },
      classify,
      locale,
    );
    for (const component of [
      classify("type.ice"),
      classify("subtype.sentry"),
      classify("subtype.rip"),
    ])
      expect(typeLine).toContain(component);
    const view = getPlayerView(passed, "runner");
    for (const offerView of [view, buildMatchPlayerOffer(view)]) {
      const offer = offerView.legalActions.find((a) => a.type === "jack_out")!;
      expect(offer.costs[0]?.credits).toBe(3);
      expect(boardCardActionLabel(offerView, offer, titles, locale)).toContain(
        "3",
      );
    }
    expect(passed.run?.jackOutRipMultiplierForRun).toBe(1);
    expect(passed.runner.credits - stopped.runner.credits).toBe(3);
    expect(stopped.runner.credits).toBe(0);
    expect(stopped.run).toBeUndefined();
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(stopped, side).publicEvents.slice(-3);
      expect(events.at(-1)?.publicPayload).toMatchObject({
        actionType: "jack_out",
        jackOutAdditionalCost: 3,
        runnerCreditsAfter: 0,
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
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
      const t = createTranslator({ locale, messages, namespace: "Chronicle" });
      const paid = t("event.breakerPaymentPoolOnly", { amount: 3 }).replace(/\.$/u, "");
      expect(plain(html).split(paid)).toHaveLength(2);
      expect(plain(html)).toContain(
        details("jackOutNoAccess", { server: t("server.rd") }).replace(/\s+([:.;])/gu, "$1"),
      );
    }
  },
);
