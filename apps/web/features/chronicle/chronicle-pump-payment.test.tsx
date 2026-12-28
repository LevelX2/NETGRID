import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { paidPump } from "../../../../tests/maintenance-window/final-support/chronicle-pump.fixture";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { coalesceAiPumpPresentationEvents } from "./model/ai-pump-presentation";
import { deriveOpponentActionCues } from "../../app/action-cues";

const messages = { de, en, fr };
const normalize = (s: string) =>
  s
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1")
    .trim();
const catalog = listPublicCardViews();

it.each(["mixed", "run", "pool", "hidden", "bank"] as const)(
  "shows each real pump payment and reserve debit once for %s",
  (kind) => {
    const { after } = paidPump(kind);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(after, side);
      const event = view.publicEvents.at(-1)!;
      const ids = publicChronicleCardDefinitionIds(event);
      const bank = kind === "bank" || kind === "mixed";
      expect(ids.includes(668)).toBe(bank);
      expect(ids).not.toContain(398);
      expect(ids).not.toContain(54);
      for (const locale of ["de", "en", "fr"] as const) {
        const cards = Object.fromEntries(
          catalog
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const contributions: string[] = [];
        if (bank) {
          const source = t("event.breakerPaymentSource", {
            amount: kind === "mixed" ? 1 : 2,
            source: cards[668]!.title,
          });
          const left = t("event.breakerReserveLeft", {
            remaining: kind === "mixed" ? 0 : 1,
          });
          contributions.push(source + " (" + left + ")");
        }
        if (kind === "hidden")
          contributions.push(t("event.breakerPaymentHidden", { amount: 1 }));
        if (kind === "mixed" || kind === "hidden")
          contributions.push(t("event.breakerPaymentPool", { amount: 1 }));
        if (kind === "run")
          contributions.push(
            t("event.breakerPaymentTemporary", { amount: 1 }),
            t("event.breakerPaymentBadPublicity", { amount: 1 }),
          );
        const payment = normalize(
          kind === "pool"
            ? t("event.breakerPaymentPoolOnly", { amount: 2 })
            : t("event.breakerPayment", {
                amount: 2,
                sources: contributions.join(", "),
              }),
        );
        const item = formatChronicleEvent(event, side, {
          translate: t,
          cardPresentationsById: cards,
        });
        expect(normalize(item.title)).toContain(payment);
        if (locale === "de") {
          const german = formatChronicleEvent(event, side, {
            cardPresentationsById: cards,
          });
          expect(normalize(german.title)).toContain(payment);
          expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, undefined)).toHaveLength(
            0,
          );
        }
        if (side === "corp") {
          const cues = deriveOpponentActionCues({
            viewerSide: side,
            playerView: view,
            events: [event],
            translate: t,
            contextByEventId: {
              [event.eventId]: { cardPresentationsById: cards },
            },
          });
          expect(cues[0]?.title).toBe(item.title);
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = normalize(accessibleCreditText(html));
          expect(text.split(payment), text).toHaveLength(2);
          expect(text.replace(payment, "")).not.toMatch(
            /\b2 (credits|crédits)\b/iu,
          );
          expect(html).not.toMatch(/concealed-reserve|concealed-twin/);
          if (bank) expect(text.split(cards[668]!.title)).toHaveLength(2);
        }
      }
    }
  },
);

it.each(["pool", "run", "hidden", "mixed"] as const)(
  "keeps non-pool payments distinct and totals a pure AI pool series for %s",
  (kind) => {
    const { after, breaker } = paidPump(kind);
    const final = apply(
      after,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === breaker,
    );
    // Only AI presentation metadata is synthetic.
    const events = getPlayerView(final, "corp")
      .publicEvents.slice(-2)
      .map((event) => ({
        ...event,
        publicPayload: {
          ...event.publicPayload,
          aiReasonCode: "runner.encounter.pump_breaker",
        },
      }));
    const copy = structuredClone(events);
    const grouped = coalesceAiPumpPresentationEvents(events);
    expect(events).toEqual(copy);
    if (kind === "pool") {
      expect(grouped).toHaveLength(1);
      expect(grouped[0]!.publicPayload).toMatchObject({
        pumpCount: 2,
        pumpCreditCostTotal: 4,
        breakerCreditsPaid: 4,
        breakerPoolCreditsPaid: 4,
        creditChanges: [
          {
            side: "runner",
            before: after.runner.credits + 2,
            after: final.runner.credits,
          },
        ],
      });
    } else expect(grouped).toEqual(events);
  },
);

it("rejects missing and contradictory payment evidence before grouping", () => {
  const { after } = paidPump("pool");
  const event = getPlayerView(after, "corp").publicEvents.at(-1)!;
  // Controlled corruptions of a real payment, including a contradictory opening.
  for (const patch of [
    { breakerCreditsPaid: undefined },
    { pumpBreakerCreditCost: 1 },
    { runnerCostPenaltySupportWindowOpened: true },
  ]) {
    const bad = {
      ...event,
      publicPayload: {
        ...event.publicPayload,
        aiReasonCode: "runner.encounter.pump_breaker",
        ...patch,
      },
    };
    expect(() => coalesceAiPumpPresentationEvents([bad])).toThrow(
      /chronicle_(breaker|pump|unsettled_pump)_payment/,
    );
  }
});
