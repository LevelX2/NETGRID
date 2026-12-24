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
    const declarations = (selector: RegExp) => {
      const matches = [...css.matchAll(selector)];
      if (!matches.length) throw new Error("Missing required select layout rule");
      return Object.fromEntries(matches.flatMap(([, body]) =>
        [...body!.matchAll(/([\w-]+)\s*:\s*([^;]+);/gu)]
          .map(([, property, value]) => [property, value!.trim()]),
      ));
    };
    expect(declarations(/^\.sideSelectionControl select\s*\{([^}]*)\}/gmu))
      .toMatchObject({
        "-webkit-appearance": "none",
        appearance: "none",
        "padding-right": "36px",
        "padding-left": "44px",
      });
    expect(declarations(/^\.sideSelectionControl::after\s*\{([^}]*)\}/gmu))
      .toMatchObject({ right: "14px", "pointer-events": "none" });
    expect(declarations(/^\.deckSlotTrigger\s*\{([^}]*)\}/gmu))
      .toMatchObject({ display: "flex", gap: "8px" });

  });
});
