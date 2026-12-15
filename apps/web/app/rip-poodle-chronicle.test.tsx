import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { poodle, poodleEncounter } from "../../../tests/cards/poodle/fixture";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1");
it.each([
  ["de", de, "ICE – Sentry / Watchdog / RIP"],
  ["en", en, "ICE – Sentry / Watchdog / RIP"],
  ["fr", fr, "Glace – Sentinelle / Watchdog / RIP"],
] as const)(
  "uses the exact source, credits lost and credits left in %s",
  (locale, messages, typeLine) => {
    const f = poodleEncounter({ temporary: true, stealth: [2, 1, 0] });
    const result = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const card = titles[poodle]!;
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
    ).toBe(typeLine);
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    for (const side of ["runner", "corp"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(result, side).publicEvents.slice(-1)}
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
      for (const [definition, remaining] of [
        [223, 1],
        [247, 0],
      ] as const) {
        const expected = details("stealthSourceCreditLoss", {
          source: card.title,
          target: titles[definition]!.title,
          amount: 1,
          remaining,
        });
        const copy = expected.replace(/\s+([:.;])/gu, "$1");
        if (locale === "fr") expect(html).toContain('data-credit-amount="1"');
        expect(plain(html)).toContain(locale === "fr" ? copy.replace("1 crédits", "1") : copy);
      }
      expect(plain(html)).not.toContain("unknown");
      expect(plain(html)).not.toContain(titles[283]!.title);
    }
  },
);
