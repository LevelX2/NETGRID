import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl";
import { describe, expect, it } from "vitest";
import { markupAttributes, markupElementTexts, markupText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardSetPicker } from "./CardSetPicker";

const messages = { de, en, fr };
function render(
  locale: "de" | "en" | "fr",
  variant: "direct" | "compact",
  extra = false,
  selection?: Record<string, boolean>,
) {
  return renderToStaticMarkup(
    createElement(IntlProvider, {
      locale,
      messages: messages[locale],
      children: createElement(CardSetPicker, {
        variant,
        selection: selection ?? {
          "originalset-v1": true,
          classic: false,
          proteus: true,
          "maintenance-window": true,
          "future-set": true,
        },
        ...(variant === "direct"
          ? {
              counts: {
                "originalset-v1": 374,
                classic: 0,
                proteus: 1,
                "maintenance-window": 60,
              },
            }
          : {}),
        sets: extra
          ? [
              ...SELECTABLE_CARD_SETS,
              {
                setId: "future-set",
                displayNames: {
                  de: "Neues Set",
                  en: "New Set",
                  fr: "Nouveau set",
                },
                cardPoolRole: "addon",
                sortOrder: 50,
              },
            ]
          : SELECTABLE_CARD_SETS,
        testIdPrefix: "sets",
        onSelectionChange: () => {},
      }),
    }),
  );
}

describe("shared set selection", () => {
  it.each(["de", "en", "fr"] as const)(
    "prints the localized base and expansion titles in %s",
    (locale) => {
      const markup = render(locale, "direct");
      const labels = markupElementTexts(markup, "label");
      const packTitles = markupAttributes(markup, "svg", "data-pack-title");
      SELECTABLE_CARD_SETS.forEach((set, index) => {
        const base = set.cardPoolRole === "base";
        const title = base
          ? messages[locale].CardSets.basePack
          : set.displayNames[locale];
        expect(labels[index]).toContain(set.displayNames[locale]);
        expect(packTitles[index]?.toLocaleLowerCase(locale)).toBe(title.toLocaleLowerCase(locale));
      });
    },
  );
  it.each(["direct", "compact"] as const)(
    "binds one decorative pack to each selectable set in %s",
    (variant) => {
      const markup = render("de", variant);
      const labels = markup.match(/<label[^>]*>.*?<\/label>/g) ?? [];
      expect(labels).toHaveLength(SELECTABLE_CARD_SETS.length);
      SELECTABLE_CARD_SETS.forEach(({ setId }, index) => {
        expect(labels[index]).toContain(`data-testid="sets-${setId}"`);
        expect(labels[index]).toContain(`src="/set-covers/${setId}.webp"`);
        expect(labels[index]).toContain('alt=""');
      });
    },
  );

  it.each([
    ["de", "Originalset", "Wartungsfenster", "Neues Set"],
    ["en", "Original Set", "Maintenance Window", "New Set"],
    ["fr", "Set original", "Fenêtre de maintenance", "Nouveau set"],
  ] as const)(
    "localizes existing and newly supplied sets in %s",
    (locale, base, maintenance, future) => {
      const markup = render(locale, "direct", true);
      const labels = markupElementTexts(markup, "label");
      for (const name of [base, maintenance, future])
        expect(labels.some(label => label.includes(name))).toBe(true);
      expect(markup).toContain('data-testid="sets-future-set"');
      expect(markup).not.toContain("Set anzeigen");
    },
  );

  it("only shows selected sets in the closed match summary, in catalogue order", () => {
    const markup = render("de", "compact", false, {
      classic: true,
      proteus: true,
      "originalset-v1": false,
    });
    const summary = markup.match(/<summary>(.*?)<\/summary>/)?.[1];
    expect(summary).toContain('aria-label="Proteus, Classic"');
    expect(summary?.match(/data-pack="[^"]+"/g)).toEqual([
      'data-pack="proteus"',
      'data-pack="classic"',
    ]);
    expect(summary).not.toContain("<input");
  });

  it("keeps the base selectable in filters and disables sets without matching cards", () => {
    const markup = render("de", "direct");
    expect(markup).toMatch(
      /<input(?=[^>]*data-testid="sets-originalset-v1")(?=[^>]*checked="")(?![^>]*disabled)/,
    );
    expect(markup).toMatch(
      /<input(?=[^>]*data-testid="sets-classic")(?=[^>]*disabled="")/,
    );
    expect(markup).not.toContain("<details");
    expect(markupText(markup)).toContain("1 Karte");
    expect(markupText(markup)).toContain("374 Karten");
  });

  it.each(["de", "en", "fr"] as const)(
    "keeps the base optional in a collapsed, accessible list in %s",
    (locale) => {
      const markup = render(locale, "compact");
      expect(markup).toMatch(/<details(?:\s[^>]*)?>/);
      expect(markup).toContain("<summary>");
      expect(markup).toMatch(
        /<input(?=[^>]*data-testid="sets-originalset-v1")(?=[^>]*checked="")(?![^>]*disabled)/,
      );
      expect(markupText(markup)).toContain(messages[locale].CardSets.atLeastOneSet);
    },
  );
  it.each(["originalset-v1", "proteus"])(
    "keeps only the final selected set %s checked",
    (id) => {
      const markup = render("de", "compact", false, { [id]: true });
      expect(markup).toMatch(
        new RegExp(
          `<input(?=[^>]*data-testid="sets-${id}")(?=[^>]*disabled="")(?=[^>]*checked="")(?=[^>]*aria-describedby)`,
        ),
      );
      if (id !== "originalset-v1")
        expect(markup).toMatch(
          /<input(?=[^>]*data-testid="sets-originalset-v1")(?![^>]*checked)(?![^>]*disabled)/,
        );
    },
  );
});
