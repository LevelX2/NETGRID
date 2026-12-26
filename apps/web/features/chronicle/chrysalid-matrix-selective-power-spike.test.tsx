import { accessibleCreditText, markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  breaks,
  choose,
  finishTrace,
  offer,
  spikeFixture,
} from "../../../../tests/chrysalid-matrix/selective-power-spike/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1037: {
    title: "Selective Power Spike",
    type: "operation",
    localizations: { de: { title: "Gezielte Spannungsspitze", rulesText: "" } },
  },
  449: {
    title: "Data Wall",
    type: "ice",
    localizations: { de: { title: "Datenwall", rulesText: "" } },
  },
};
const f = spikeFixture();
const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
const traced = choose(paid, f.source);
const settled = finishTrace(traced, 1, 0);
const exited = apply(
  settled,
  offer(settled, "runner", (a) => a.type === "continue_run"),
);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows C037's play, committed interrupt and after-encounter debt to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(exited, side).publicEvents;
    const opening = events.find(
      (e) => e.publicPayload.paidBreakerReactionWindow === true,
    );
    expect(opening).toBeDefined();
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const payment = opening!.publicPayload;
    const cost = Number(payment.breakerCreditsPaid);
    expect(cost).toBeGreaterThan(0);
    expect(payment.breakerPoolCreditsPaid).toBe(cost);
    const window = accessibleCreditText(
      renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
          <ChroniclePanel
            events={[opening!]}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            cardLanguage={locale}
            displayMode="text-card"
            detailMode="full"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      ),
    );
    expect(window).toContain(t("details.paidBreakCountertraceWindow"));
    const costLabel = t(
      payment.breakSubroutineTotalCost === undefined
        ? "event.breakerPaymentPoolOnly"
        : "details.breakCost",
      { amount: cost },
    );
    expect(window.split(costLabel)).toHaveLength(2);
    expect(JSON.stringify(opening)).not.toContain(f.source);
    expect(
      events.find((e) => e.publicPayload.paidBreakerCountertracePlayed === true)
        ?.publicPayload,
    ).toMatchObject({
      paidBreakerCountertraceSourceDefinitionId: 1037,
      paidBreakerCountertraceIceDefinitionId: 449,
      paidBreakerCountertracePlayCredits: 0,
    });
    expect(
      events.find(
        (e) => e.publicPayload.paidBreakerCountertraceSettled === true,
      )?.publicPayload,
    ).toMatchObject({
      paidBreakerCountertracePreventedIndex: 0,
      paidBreakerCountertraceRetryCredits: 4,
    });
    expect(
      getPlayerView(settled, side).publicEvents.some(
        (e) => e.publicPayload.paidBreakerCountertraceTrashedIce === true,
      ),
    ).toBe(false);
    expect(
      events.find(
        (e) => e.publicPayload.paidBreakerCountertraceTrashedIce === true,
      )?.publicPayload,
    ).toMatchObject({
      paidBreakerCountertraceCorpActionDebt: 1,
    });
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(markupText(html)).toContain(
      locale === "de" ? "Gezielte Spannungsspitze" : "Selective Power Spike",
    );
    expect(markupText(html)).toContain(
      {
        de: "Ein neuer Versuch kostet zusätzlich",
        en: "Another attempt costs",
        fr: "Une nouvelle tentative coûte",
      }[locale],
    );
    expect(accessibleCreditText(html)).toMatch(/4 (?:additional )?[Cc]r[eé]dits/);
    expect(markupText(html)).toContain(
      {
        de: "Die Korp verzichtet auf 1 Aktion",
        en: "Corp forgoes 1 action",
        fr: "La Corpo renonce à 1 action",
      }[locale],
    );
  },
);
