import { readStylesheet } from "../test-utils/read-stylesheet";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import { APP_LOCALES } from "../i18n/locale";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const css = readStylesheet(new URL("./globals.css", import.meta.url));

describe("decorated match-start selects", () => {
  it.each(APP_LOCALES)("shows only the deck name in %s", (locale) => {
    const messages = { de, en, fr }[locale].Decks.selection;
    const t = createTranslator({ locale, messages });
    const deck = { name: "Nachtschicht" };
    for (const source of ["standard", "personal"] as const) {
      expect(t(source, deck)).toBe(deck.name);
    }
    expect(t("randomStandard")).toBe(messages.randomStandard);
  });

  it("owns the native appearance so WebKit preserves icon and text spacing", () => {
    expect(css).toMatch(
      /\.sideSelectionControl select \{[^}]*-webkit-appearance: none;[^}]*appearance: none;[^}]*padding-right: 36px;/u,
    );
    expect(css).toMatch(
      /\.sideSelectionControl::after \{[^}]*right: 14px;[^}]*pointer-events: none;/u,
    );
    expect(css).toMatch(
      /\.sideSelectionControl select \{[^}]*padding-left: 44px;/u,
    );
    expect(css).toMatch(
      /\.deckSlotTrigger \{[^}]*display: flex;[^}]*gap: 8px;/u,
    );
  });
});
