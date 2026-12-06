import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "./ChroniclePanel";
import { expect, it } from "vitest";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  wrongAddressRunnerWindow,
  isWrongAddressPlay,
} from "../../../../packages/engine/src/test-fixtures/wrong-address-fixture";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "../../app/chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "shows the native transfer's source and both credit changes in %s from either side",
  (locale) => {
    const state = apply(
      wrongAddressRunnerWindow(2),
      "runner",
      isWrongAddressPlay,
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const title = locale === "de" ? "Falsch zugestellt" : "Wrong Address";
    const presentations = { 693: { title } };
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: presentations,
        turnSide: "runner",
        omitTurnActorPrefix: true,
      });
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      const html = renderToStaticMarkup(
        createElement(IntlProvider, {
          locale,
          messages: messages[locale],
          timeZone: "UTC",
          onError: (error) => {
            throw error;
          },
          children: createElement(ChroniclePanel, {
            events: [event],
            side,
            cardDetailsById: {},
            cardPresentationsById: presentations,
            displayMode: "text-card",
            detailMode: "simple",
            cardLanguage: "en",
            onFocusCard: () => {},
          }),
        }),
      );
      expect(html).toContain(title);
      expect(accessibleCreditMarkup(html)).toMatch(
        locale === "de"
          ? /2 Credits verloren/
          : locale === "en"
            ? /lost 2 credits/
            : /2 crédits perdus/,
      );
      expect(accessibleCreditMarkup(html)).toMatch(
        locale === "de"
          ? /2 Credits erhalten/
          : locale === "en"
            ? /gained 2 credits/
            : /2 crédits reçus/,
      );
      expect(html).not.toContain("Boreas");
      expect(item.title).toContain(title);
      const corpLabel =
        side === "corp"
          ? { de: "Du", en: "You", fr: "Vous" }[locale]
          : { de: "Korp", en: "Corp", fr: "Corp" }[locale];
      expect(item.title).toContain(corpLabel);
      expect(item.title).toMatch(
        locale === "de"
          ? /2 Credits verloren/
          : locale === "en"
            ? /lost 2 credits/
            : /2 crédits perdus/,
      );
      expect(item.title).toMatch(
        locale === "de"
          ? /2 Credits erhalten/
          : locale === "en"
            ? /gained 2 credits/
            : /2 crédits reçus/,
      );
      expect(item.title).not.toContain("Boreas");
      expect(
        formatChronicleEffectItems(event, side, presentations, translate),
      ).toEqual([]);
    }
  },
);
