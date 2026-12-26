import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { actionPresentationText } from "../i18n/action-presentation";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { redirectorEncounter } from "../../../tests/cards/redirector/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows quotes and public Stealth payments for wall and sentry in %s",
  (locale, messages) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [family, bits] of [
      ["wall", 3],
      ["sentry", 6],
    ] as const) {
      const f = redirectorEncounter(family, bits);
      let s = f.encounter;
      for (let i = 0; i < f.spec.strength; i++)
        s = apply(
          s,
          "runner",
          (a) => a.type === "pump_breaker" && a.source === f.breaker,
        );
      const offer = getPlayerView(s, "runner").legalActions.find(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      )!;
      expect(actionButtonLabel(offer, cards, locale).toLowerCase()).toContain(
        actionPresentationText(locale, "actionBreakSubroutine", {
          number: 1,
        }).toLowerCase(),
      );
      expect(offer.costs).toHaveLength(1);
      expect(offer.costs[0]?.credits).toBe(f.spec.breakPrice);
      const payingIndex = family === "wall" ? 0 : 1;
      const beforeBreak = f.stealthSources.map((id) =>
        cardCounterAmount(s, id, "bit"),
      );
      const payerId = f.stealthSources[payingIndex]!;
      const payerPublicRef = publicInstallationOf(s, payerId);
      const beforeCredits = s.runner.credits;
      const beforePublicity = s.run?.badPublicityCredits;
      s = apply(s, "runner", (a) => a.actionId === offer.actionId);
      const payingDefinitionId = family === "wall" ? 223 : 247;
      expect(s.runner.credits).toBe(beforeCredits);
      expect(s.run?.badPublicityCredits).toBe(beforePublicity);
      expect(s.run?.brokenSubroutineIndexes).toContain(0);
      expect(
        f.stealthSources.map((id) => cardCounterAmount(s, id, "bit")),
      ).toEqual(
        beforeBreak.map(
          (count, index) =>
            count - (index === payingIndex ? f.spec.breakPrice : 0),
        ),
      );
      const eventText = createTranslator({
        locale,
        messages,
        namespace: "Chronicle.event",
      });
      const normalize = (text: string) =>
        text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(s, side).publicEvents.slice(-2);
        const receipt = events.at(-1)?.publicPayload;
        expect(receipt).toMatchObject({
          breakerCreditsPaid: f.spec.breakPrice,
          breakerPoolCreditsPaid: 0,
          breakerBadPublicityCreditsPaid: 0,
          breakerTemporaryCreditsPaid: 0,
          breakerHiddenHostedCreditsPaid: 0,
          breakerCreditSourceDefinitionIds: String(payingDefinitionId),
          breakerCreditSourceAmounts: String(f.spec.breakPrice),
        });
        expect(
          receipt?.resolvedEffects?.find(
            (e) => e.reason === "icebreaker_payment",
          ),
        ).toMatchObject({
          sourceCardInstanceId: side === "runner" ? payerId : payerPublicRef,
          sourceDefinitionId: payingDefinitionId,
          cardDefinitionId: 1192,
          removedCounterAmount: f.spec.breakPrice,
          remainingCounters: 0,
        });
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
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
        for (const word of [
          cards[1192]!.title,
          cards[f.spec.definitionId]!.title,
          cards[payingDefinitionId]!.title,
        ])
          expect(normalize(accessibleCreditText(html))).toContain(word);
        const source = eventText("breakerPaymentSource", {
          amount: f.spec.breakPrice,
          source: cards[payingDefinitionId]!.title,
        });
        expect(normalize(accessibleCreditText(html))).toContain(
          normalize(
            eventText("breakerPayment", {
              amount: f.spec.breakPrice,
              sources: `${source} (${eventText("breakerReserveLeft", { remaining: 0 })})`,
            }),
          ),
        );
      }
    }
  },
);
