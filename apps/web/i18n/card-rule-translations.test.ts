import { createRuntimeCardsById } from "@netgrid/catalog";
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

  it("sends the Runner to the outermost rezzed ICE on Trapdoor", () => {
    expect(
      cardRulesText({ definitionId: 18, englishRulesText, locale: "fr" }),
    ).toContain("rencontre la glace rezzée la plus extérieure");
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
    const bay = createRuntimeCardsById()[650]!;
    expect(
      cardRulesText({
        definitionId: bay.catalogCardId,
        englishRulesText: bay.text,
        locale: "fr",
        localizations: bay.localizations,
      }),
    ).toContain("+1 à la taille maximale de votre main.");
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
