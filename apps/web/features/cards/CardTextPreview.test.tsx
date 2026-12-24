import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { CardTextPreview, cardTextPreviewType } from "./CardTextPreview";
import { markupAttributes, markupText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
const catalogs = { de, en, fr };

describe("CardTextPreview", () => {
  it("provides density-aware title, metrics and formatted rules", () => {
    for (const density of ["thumb", "table", "preview"] as const) {
      const html = renderToStaticMarkup(<IntlProvider locale="en" messages={en} timeZone="UTC"><CardTextPreview title="Fixture Wall" cardType="ice" typeLine="ICE — Wall" metricLine="Rez 3 · Strength 2" rulesText="[Subroutine] End the run." density={density} /></IntlProvider>);
      expect(markupText(html)).toContain("Fixture Wall");
      expect(markupText(html)).toContain("ICE — Wall");
      expect(markupText(html)).toContain("Rez 3 · Strength 2");
      expect(markupText(html)).toContain("End the run.");
      expect(markupAttributes(html, "span", "aria-label")).toContain("Subroutine");
      expect(markupAttributes(html, "span", "data-card-text-preview-density")).toContain(density);
    }
  });

  it("shows a clear loading state until catalog rules arrive", () => {
    for (const locale of ["de", "en", "fr"] as const) {
      const html = renderToStaticMarkup(<IntlProvider locale={locale} messages={catalogs[locale]} timeZone="UTC"><CardTextPreview title="Fixture Wall" density="preview" /></IntlProvider>);
      expect(markupText(html)).toContain(catalogs[locale].Cards.textLoading);
    }
    expect(cardTextPreviewType(" ICE ")).toBe("ice");
    expect(cardTextPreviewType("bad type!")).toBe("unknown");
  });
});
