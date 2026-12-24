import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { CardTextPreview } from "../features/cards/CardTextPreview";
import en from "../messages/en.json";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("deck card image fallback", () => {
  it("switches the thumbnail to text after all image variants fail", () => {
    const source = readFileSync(
      new URL("../features/decks/DeckCardThumb.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain(
      "const [imageUnavailable, setImageUnavailable] = useState(false)",
    );
    expect(source).toContain("onUnavailable={() => setImageUnavailable(true)}");
    expect(source).toContain("<CardTextPreview");
    const markup = renderToStaticMarkup(createElement(IntlProvider, {
      locale: "en", messages: en, timeZone: "UTC",
      children: createElement(CardTextPreview, {
        title: "Synthetic Image-Free Card",
        cardType: "program", typeLine: "Runner Program", metricLine: "Cost 3",
        rulesText: "Draw one card.", density: "table",
      }),
    }));
    expect(markup).not.toMatch(/<img\b/);
    const text = markup.replace(/<[^>]+>/g, "");
    expect(text).toContain("Synthetic Image-Free Card");
    expect(text).toContain("Runner Program");
    expect(text).toContain("Cost 3");
    expect(text).toContain("Draw one card.");
  });

  it("supplies type, metrics and rules in the deck editor and deck table", () => {
    const builderSource = readFileSync(
      new URL("../features/decks/DeckBuilderCards.tsx", import.meta.url),
      "utf8",
    );
    const tableSource = readFileSync(
      new URL("../features/decks/DeckTableBoard.tsx", import.meta.url),
      "utf8",
    );

    expect(builderSource).toContain("typeLine={typeLine}");
    expect(builderSource).toContain("metricLine={cardMetricLine(detail)}");
    expect(builderSource).toContain('textDensity="table"');
    expect(tableSource).toContain(
      "typeLine={formatCardTypeLine(card, classification, locale)}",
    );
    expect(tableSource).toContain("metricLine={cardMetricLine(detail)}");
  });

  it("falls back from an unavailable image tooltip to the enhanced text tooltip", () => {
    const source = readFileSync(
      new URL("../features/decks/DeckCardTooltipTrigger.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain(
      "const [tooltipImageUnavailable, setTooltipImageUnavailable] = useState(false)",
    );
    expect(source).toMatch(
      /tooltipMode\s*===\s*"image"\s*\?\s*"enhanced"\s*:\s*tooltipMode/,
    );
    expect(source).toContain(
      "onUnavailable={() => setTooltipImageUnavailable(true)}",
    );
    expect(source).toContain("cardTooltipType-${card.type}");
    expect(source).not.toContain("Kartenbild ${card.title");
  });

  it("shrinks long text previews instead of hard-clamping their rule lines", () => {
    const source = readFileSync(
      new URL("../features/cards/CardTextPreview.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain("new ResizeObserver(scheduleFit)");
    expect(source).toContain('"--card-text-preview-scale": textScale');
    expect(source).not.toContain("line-clamp");
  });
});
