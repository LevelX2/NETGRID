import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  fixedRezSurchargeAction,
  fixedRezSurchargeFixture,
  startFixedRezSurchargeRun,
} from "../../../../packages/engine/src/test-fixtures/rip-fixed-rez-surcharge.test-support";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };
const publicCards = listPublicCardViews();
function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}
type Locale = keyof typeof messages;

function presentation(locale: Locale) {
  const cards = Object.fromEntries(
    publicCards.map((card) => [
      card.cardDefinitionId,
      { ...card, title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
  const translate = createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
  return { cards, translate };
}

function withoutSurcharge(event: PublicGameEvent): PublicGameEvent {
  const copy = structuredClone(event);
  delete copy.publicPayload.corpRezCostSurchargeKind;
  delete copy.publicPayload.corpRezCostSurchargeAmount;
  delete copy.publicPayload.corpRezCostSurchargeSourceDefinitionId;
  return copy;
}

function renderEvent(
  event: PublicGameEvent,
  side: Side,
  locale: Locale,
  detailMode: "simple" | "full",
) {
  const { cards } = presentation(locale);
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
      onError={(error) => {
        throw error;
      }}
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
}

describe("RIP fixed rez surcharge chronicle", () => {
  it("keeps the native run and rez entries and shows public source, duration and actual payment in DE/EN/FR", () => {
    const fixture = fixedRezSurchargeFixture();
    let state = startFixedRezSurchargeRun(fixture.state, fixture.sourceId);
    const startId = state.eventLog.at(-1)!.eventId;
    const creditsBeforeRez = state.corp.credits;
    state = fixedRezSurchargeAction(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === fixture.iceId,
    );
    const rezId = state.eventLog.at(-1)!.eventId;
    expect(creditsBeforeRez - state.corp.credits).toBe(2);
    expect(state.cardInstances[fixture.iceId]?.rezzed).toBe(true);
    const stateHash = hashState(state);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents;
      const start = events.find((event) => event.eventId === startId)!;
      const rez = events.find((event) => event.eventId === rezId)!;
      expect(start.publicPayload).toMatchObject({
        corpRezCostSurchargeKind: "fixed",
        corpRezCostSurchargeAmount: 1,
        corpRezCostSurchargeSourceDefinitionId: 1199,
      });
      expect(rez.publicPayload).toMatchObject({
        corpRezCostSurchargeAmount: 1,
        corpRezCostSurchargeSourceDefinitionId: 1199,
        rezCostPaid: 2,
      });
      freeze(start);
      freeze(rez);
      for (const locale of ["de", "en", "fr"] as const) {
        const { cards, translate } = presentation(locale);
        const source = cards[1199]!.title;
        const context = { cardPresentationsById: cards, translate };
        for (const [event, key] of [
          [start, "details.runRezSurchargeStarted"],
          [rez, "details.runRezSurchargePaid"],
        ] as const) {
          const suffix = translate(key, { source, amount: 1, total: 2 });
          const base = formatChronicleEvent(
            withoutSurcharge(event),
            side,
            context,
          );
          const item = formatChronicleEvent(event, side, context);
          const plainPrice = translate("details.rezPaid", { amount: 2 });
          const action = event === rez
            ? base.title.replace(plainPrice, "").trim()
            : base.title;
          expect(action).not.toBe("");
          if (event === rez) {
            expect(base.title.split(plainPrice)).toHaveLength(2);
            expect(item.title).not.toContain(plainPrice);
            expect(item.description ?? "").not.toContain(plainPrice);
          }
          expect(item.title).toContain(action);
          expect(item.title).toContain(suffix);
          expect(item.title.indexOf(suffix)).toBeGreaterThan(
            item.title.indexOf(action),
          );
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderEvent(event, side, locale, detailMode);
            const visible = accessibleCreditText(html);
            expect(visible.split(suffix)).toHaveLength(2);
            // The once-visible surcharge text already asserts the amount(s).
            expect(html).not.toContain("MISSING_MESSAGE");
            expect(html).not.toContain("UNKNOWN_FUNCTION");
          }
        }
        // Synthetic fixed-zero receipt: must not claim any additional cost.
        const zero = {
          ...start,
          publicPayload: {
            ...start.publicPayload,
            corpRezCostSurchargeAmount: 0,
          },
        };
        const base = formatChronicleEvent(
          withoutSurcharge(zero),
          side,
          context,
        );
        const zeroSuffix = translate("details.runRezSurchargeStarted", {
          source,
          amount: 0,
          total: 2,
        });
        expect(formatChronicleEvent(zero, side, context).title).toContain(
          base.title,
        );
        expect(formatChronicleEvent(zero, side, context).title).not.toContain(
          zeroSuffix,
        );
        expect(
          accessibleCreditText(renderEvent(zero, side, locale, "full")),
        ).not.toContain(zeroSuffix);
        // No visible surcharge term at all, regardless of an erroneous amount.
        const surcharge = /Aufschlag|Zuschlag|surcharge|supplément/iu;
        expect(formatChronicleEvent(zero, side, context).title).not.toMatch(
          surcharge,
        );
        expect(
          accessibleCreditText(renderEvent(zero, side, locale, "full")),
        ).not.toMatch(surcharge);
      }
    }
    expect(hashState(state)).toBe(stateHash);
  });
});
