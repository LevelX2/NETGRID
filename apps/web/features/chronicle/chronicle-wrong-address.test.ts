import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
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
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "shows the native transfer's source and both credit changes in %s from either side",
  (locale) => {
    const before = wrongAddressRunnerWindow(2);
    const selected = getLegalActions(before, "runner").find(
      isWrongAddressPlay,
    )!;
    const state = apply(
      before,
      "runner",
      (action) => action.actionId === selected.actionId,
    );
    expect(state.corp.credits).toBe(before.corp.credits - 2);
    expect(state.runner.credits).toBe(before.runner.credits + 2);
    expect(state.runner.heap).toContain(selected.source);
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
    const gain = translate("details.compactGain", { amount: 2 });
    const loss = translate("details.compactLose", { amount: 2 });
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: presentations,
        turnSide: "runner",
        omitTurnActorPrefix: true,
      });
      expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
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
      const visible = accessibleCreditText(html);
      expect(visible).toContain(title);
      expect(visible.split(loss)).toHaveLength(2);
      expect(visible.split(gain)).toHaveLength(2);
      expect(html).not.toContain("Boreas");
      expect(item.title).toContain(title);
      const corpLabel =
        side === "corp"
          ? { de: "Du", en: "You", fr: "Vous" }[locale]
          : { de: "Korp", en: "Corp", fr: "Corp" }[locale];
      expect(item.title).toContain(corpLabel);
      expect(item.title).toContain(loss);
      expect(item.title).toContain(gain);
      expect(item.title).not.toContain("Boreas");
      expect(
        withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate).some(
          (effect) =>
            effect.title.includes(gain) || effect.title.includes(loss),
        ),
      ).toBe(false);
    }
  },
);
