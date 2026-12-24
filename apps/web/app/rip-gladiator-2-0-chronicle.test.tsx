import { spacedMarkupText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { getPublicCardView } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  gladiator,
  gladiatorEncounter,
} from "../../../tests/cards/gladiator-2-0/fixture";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const locales = [
  ["de", de, "ICE – Sentry / AP / Sword / RIP"],
  ["en", en, "ICE – Sentry / AP / Sword / RIP"],
  ["fr", fr, "Glace – Sentinelle / AP / Sword / RIP"],
] as const;

it.each(locales)(
  "renders source, printed type line and actual damage in %s",
  (locale, messages, typeLine) => {
    const title = { de: "Gladiator 2.0", en: "Gladiator 2.0", fr: "Gladiateur 2.0" }[locale];
    const { encounter, ice } = gladiatorEncounter({
      amount: 3,
      temporary: true,
    });
    const actions = buildMatchPlayerOffer(
      getPlayerView(encounter, "runner"),
    ).legalActions;
    expect(actions.find((a) => a.type === "continue_run")).toBeDefined();
    const after = apply(encounter, "runner", (a) => a.type === "continue_run");
    const card = getPublicCardView(gladiator)!;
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
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    expect(after.corp.archives).toContain(ice);
    expect(after.runner.grip).toHaveLength(encounter.runner.grip.length - 3);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(after, side);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-3)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={{ [gladiator]: card }}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const copy = spacedMarkupText(html)
        .replace(/\s+([.:])/gu, "$1");
      const expected = translate("subroutineDamage", {
        source: title,
        number: 1,
        amount: 3,
        damage: messages.Chronicle.damageType.net,
      });
      expect(copy).toContain(expected.replace(/\s+([.:])/gu, "$1"));
    }
  },
);
