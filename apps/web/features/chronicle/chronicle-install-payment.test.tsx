import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import * as catalogue from "../../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import {
  fixtureInstalled,
  interfaceUpgrade,
} from "../../../../tests/cards/interface-upgrade/fixture";
import {
  accessibleCreditText,
  markupElementTexts,
} from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { runnerInstallPayment } from "./model/credit-payment";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

function purchase(split = false) {
  const initial = catalogue.fixture(9);
  initial.cardInstances.found!.definitionId = 334;
  const source = fixtureInstalled(
    initial,
    "interface-upgrade",
    interfaceUpgrade,
  );
  const ids = split
    ? [source, fixtureInstalled(initial, "second-upgrade", interfaceUpgrade)]
    : [source];
  for (const id of ids)
    initial.cardInstances[id]!.counters = { bit: 2 / ids.length };
  const offer = catalogue.choose(catalogue.play(initial), ["card_found"]);
  const done = catalogue.choose(offer, [
    catalogue.installOption(offer, "found"),
  ]);
  catalogue.assertReplay(initial, done);
  expect(offer.runner.credits).toBe(8);
  expect(done.runner.credits).toBe(0);
  expect(done.runner.rig.hardware).toContain("found");
  for (const id of ids)
    expect(done.cardInstances[id]!.counters?.bit ?? 0).toBe(0);
  return done;
}

it.each(["de", "en", "fr"] as const)(
  "shows one mixed installation payment for Artemis 2020 in %s",
  (locale) => {
    const done = purchase();
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(done, side).publicEvents.slice(-3);
      const p = events.at(-1)!.publicPayload;
      expect(p).toMatchObject({
        drawInstallTargetDefinitionId: 334,
        drawInstallCredits: 10,
        runnerInstallNormalCreditsPaid: 8,
        runnerInstallHostedCreditsPaid: 2,
      });
      expect(p.creditChanges).toContainEqual({
        side: "runner",
        before: 8,
        after: 0,
      });
      const receipt = runnerInstallPayment(events.at(-1)!)!;
      expect(receipt).toMatchObject({
        total: 10,
        poolCredits: 8,
        hostedCredits: 2,
        sourceDefinitionIds: [interfaceUpgrade],
      });
      const balance = p.creditChanges!.find(
        (change) => change.side === "runner",
      )!;
      expect(balance.after - balance.before + receipt.poolCredits).toBe(0);
      for (const mode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode={mode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        const titles = markupElementTexts(html, "strong", undefined, true).join(
          " ",
        );
        expect(titles).toContain("Artemis 2020");
        const installed = t("searchInstalled", { credits: 10 });
        const results = markupElementTexts(
          html,
          "li",
          { name: "data-result-status", value: "result" },
          true,
        );
        expect(results.filter((line) => line.includes(installed))).toEqual([
          `${cards[334]!.title} ${installed}`,
        ]);
        expect(text.split(installed)).toHaveLength(2);
        for (const fact of [
          t("paymentPool", { amount: 8 }),
          t("paymentHosted", {
            amount: 2,
            sources: cards[interfaceUpgrade]!.title,
          }),
          t("hostedAdded", { amount: 2, source: cards[334]!.title }),
        ]) {
          const fragment = fact.replace(/\.$/u, "");
          expect(titles.split(fragment), fragment).toHaveLength(2);
          expect(text.split(fragment), fragment).toHaveLength(2);
        }
        expect(text).not.toContain(t("compactGain", { amount: 2 }));
        expect(text).not.toContain(t("compactLose", { amount: 8 }));
      }
    }
  },
);

it("keeps the hosted amount aggregated across two actual copies", () => {
  const done = purchase(true);
  for (const side of ["runner", "corp"] as const) {
    const event = getPlayerView(done, side).publicEvents.at(-1)!;
    expect(event.publicPayload.runnerInstallPaymentSourceDefinitionIds).toBe(
      String(interfaceUpgrade),
    );
    expect(runnerInstallPayment(event)).toEqual({
      origin: { eventId: event.eventId, historyRevision: 0 },
      payer: "runner",
      kind: "runnerInstall",
      total: 10,
      poolCredits: 8,
      hostedCredits: 2,
      recurringWithinHosted: 0,
      temporaryCredits: 0,
      sourceDefinitionIds: [interfaceUpgrade],
    });
  }
});

it("counts a recurring share within the hosted amount and rejects contradictory splits (controlled receipts)", () => {
  const event = getPlayerView(purchase(), "corp").publicEvents.at(-1)!;
  const read = (facts: Record<string, unknown>) =>
    runnerInstallPayment({
      ...event,
      publicPayload: { ...event.publicPayload, ...facts },
    });
  expect(read({ runnerInstallRecurringCreditsPaid: 2 })).toMatchObject({
    total: 10,
    poolCredits: 8,
    hostedCredits: 2,
    recurringWithinHosted: 2,
  });
  for (const facts of [
    { runnerInstallRecurringCreditsPaid: 3 },
    { runnerInstallNormalCreditsPaid: 10 },
    { runnerInstallTemporaryCreditsPaid: -1 },
    { runnerInstallNormalCreditsPaid: undefined },
    { runnerInstallPaymentSourceDefinitionIds: "1278,1278" },
    { runnerInstallPaymentSourceDefinitionIds: "private" },
    { drawInstallCredits: 11 },
  ])
    expect(() => read(facts)).toThrow(/chronicle_install_payment_/);
});
