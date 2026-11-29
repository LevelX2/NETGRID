import { describe, expect, it } from "vitest";

import { cardRulesText } from "./card-rule-translations";

describe("translated card rules in text tooltips", () => {
  const englishRulesText =
    "Whenever you make a successful run, put a Pattel counter on a piece of ice.";

  it("keeps canonical English rules when English is selected", () => {
    expect(
      cardRulesText({
        definitionId: 258,
        englishRulesText,
        locale: "en",
      }),
    ).toBe(englishRulesText);
  });

  it("selects confirmed German and French rules by definition id", () => {
    expect(
      cardRulesText({
        definitionId: 258,
        englishRulesText,
        locale: "de",
      }),
    ).toContain("erfolgreichen Run");
    expect(
      cardRulesText({
        definitionId: 258,
        englishRulesText,
        locale: "fr",
      }),
    ).toContain("piratage");
  });

  it("falls back to English for unsupported locales or missing translations", () => {
    expect(
      cardRulesText({
        definitionId: 258,
        englishRulesText,
        locale: "es",
      }),
    ).toBe(englishRulesText);
    expect(
      cardRulesText({
        definitionId: 9142,
        englishRulesText,
        locale: "fr",
      }),
    ).toBe(englishRulesText);
  });

  it("uses canonical localized set text before the older translation catalogs", () => {
    const localizations = {
      de: { title: "Karte", rulesText: "Text aus der CardSpec." },
    };
    expect(
      cardRulesText({
        definitionId: 258,
        englishRulesText,
        locale: "de",
        localizations,
      }),
    ).toBe("Text aus der CardSpec.");
    expect(
      cardRulesText({
        definitionId: 650,
        englishRulesText,
        locale: "fr",
        localizations,
      }),
    ).toBe(englishRulesText);
    expect(
      cardRulesText({
        definitionId: undefined,
        englishRulesText: "",
        locale: "de",
        localizations,
      }),
    ).toBe("");
  });
});
