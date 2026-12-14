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
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };
const publicCards = listPublicCardViews();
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
      const unchanged = structuredClone([start, rez]);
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
          expect(item.title).toBe(`${base.title} ${suffix}`);
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderEvent(event, side, locale, detailMode);
            const visible = accessibleCreditMarkup(html).replace(
              /<[^>]*>/g,
              "",
            );
            expect(visible.split(suffix)).toHaveLength(2);
            expect(html.match(/data-credit-amount="1"/g)).toHaveLength(1);
            if (event === rez)
              expect(html.match(/data-credit-amount="2"/g)).toHaveLength(1);
            expect(html).not.toContain("MISSING_MESSAGE");
            expect(html).not.toContain("UNKNOWN_FUNCTION");
          }
        }
        // A public fixed-zero modifier must not claim any additional cost.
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
        expect(formatChronicleEvent(zero, side, context).title).toBe(
          base.title,
        );
        expect(renderEvent(zero, side, locale, "full")).not.toContain(
          'data-credit-amount="0"',
        );
      }
      expect([start, rez]).toEqual(unchanged);
    }
    expect(hashState(state)).toBe(stateHash);
  });
});
