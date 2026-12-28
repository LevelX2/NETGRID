import { readStylesheet } from "../test-utils/read-stylesheet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { CardDisplayModeSelector } from "../features/settings/OptionsPanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

describe("independent card and tooltip display preferences", () => {
  it("offers the same three presentation choices through separate controls", () => {
    const settingsSource = readFileSync(
      new URL("../features/settings/OptionsPanel.tsx", import.meta.url),
      "utf8",
    );
    const previewSource = readFileSync(
      new URL("../features/cards/CardPreviewPanel.tsx", import.meta.url),
      "utf8",
    );
    const styles = readStylesheet(new URL("./globals.css", import.meta.url));

    expect(settingsSource).toContain("export function CardDisplayModeSelector");
    expect(settingsSource).toContain("function CardTooltipModeSelector");
    expect(settingsSource).toContain('data-testid="card-tooltip-image"');
    expect(settingsSource).toContain('data-testid="card-tooltip-text"');
    expect(settingsSource).toContain('data-testid="card-tooltip-compact"');
    for (const control of [
      "CardDisplaySettings",
      "CardTooltipSettings",
      "CardImageSkinSettings",
    ])
      expect(
        settingsSource.match(new RegExp(`<${control}\\b`, "g")),
      ).toHaveLength(1);
    const tooltipSettings = settingsSource.slice(
      settingsSource.indexOf("function CardTooltipSettings("),
      settingsSource.indexOf("function CardTooltipModeSelector("),
    );
    expect(tooltipSettings).toContain("normalizeCardTooltipHoverDelayMs(");
    expect(tooltipSettings).toContain("<CardLanguageSelect");
    expect(tooltipSettings).toContain("value={language}");
    expect(tooltipSettings).toContain("onChange={onLanguage}");
    expect(tooltipSettings).not.toContain('disabled={mode === "image"}');
    expect(styles).toMatch(
      /\.cardTooltipSecondaryControls(?:\s*,[^{}]+)?\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/u,
    );
    expect(previewSource).not.toContain("CardDisplayModeSelector");
    expect(previewSource).not.toContain("CardTooltipModeSelector");
    expect(previewSource).not.toContain("onDisplayMode");
    expect(previewSource).not.toContain("onTooltipMode");
  });

  it.each([["de", de], ["en", en], ["fr", fr]] as const)("shows the chosen card display mode in %s", (locale, messages) => {
    for (const [mode, testId] of [["placeholder", "image"], ["text-card", "text"], ["compact", "compact"]] as const) {
      const html = renderToStaticMarkup(createElement(IntlProvider, { locale, messages, timeZone: "UTC",
        children: createElement(CardDisplayModeSelector, { mode, onChange: () => {} }) }));
      const buttons = [...html.matchAll(/<button\b[^>]*>/g)].map(match => match[0]);
      const pressed = buttons.filter(button => button.includes('aria-pressed="true"'));
      expect(pressed).toHaveLength(1);
      expect(pressed[0]).toContain(`data-testid="card-display-${testId}"`);
      for (const choice of ["image", "text", "compact"]) {
        expect(buttons.some(button => button.includes(`data-testid="card-display-${choice}"`))).toBe(true);
      }
    }
  });

  it("lets text tooltips size to their content while retaining a viewport cap", () => {
    const cardSource = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );
    const chronicleSource = readFileSync(
      new URL(
        "../features/chronicle/ChronicleCardTrigger.tsx",
        import.meta.url,
      ),
      "utf8",
    );
    const deckSource = readFileSync(
      new URL("../features/decks/DeckCardTooltipTrigger.tsx", import.meta.url),
      "utf8",
    );
    const styles = readStylesheet(new URL("./globals.css", import.meta.url));

    const placementSource = readFileSync(
      new URL("../features/cards/useCardTooltipPlacement.ts", import.meta.url),
      "utf8",
    );
    for (const source of [chronicleSource, deckSource]) {
      expect(source).toContain("useCardTooltipPlacement(");
    }
    for (const source of [cardSource, placementSource]) {
      expect(source).toContain('width: "max-content"');
      expect(source).toContain("maxWidth: `${tooltipMaxWidth}px`");
    }
    expect(styles).toMatch(
      /\.cardTooltip\s*\{[\s\S]*?width: max-content;[\s\S]*?max-width: min\(300px, calc\(100vw - 32px\)\);/u,
    );
    expect(styles).toMatch(
      /\.chronicleCardTooltip\s*\{[\s\S]*?width: max-content;[\s\S]*?max-width: min\(300px, calc\(100vw - 32px\)\);/u,
    );
  });
});
