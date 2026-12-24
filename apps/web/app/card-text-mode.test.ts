import { readStylesheet } from "../test-utils/read-stylesheet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("text card display", () => {
  it("uses a fixed card frame and an unclamped measured text scale", () => {
    const cardSource = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );
    const styles = readStylesheet(new URL("./globals.css", import.meta.url));

    expect(cardSource).toContain(
      "const [textCardScale, setTextCardScale] = useState(1)",
    );
    expect(cardSource).toContain("const requiredHeight = element.scrollHeight");
    expect(cardSource).toContain("style={cardStyle}");
    expect(styles).toContain(".card.textCard {");
    expect(styles).toMatch(/\.card\.textCard\s*\{[^}]*aspect-ratio:\s*5\s*\/\s*7;/);
    expect(styles).toContain(".card.textCard .cardRulesPreview {");
    expect(styles).toContain("-webkit-line-clamp: unset;");
  });

  it("keeps type colours as subtle text-card accents", () => {
    const styles = readStylesheet(new URL("./globals.css", import.meta.url));

    expect(styles).toContain(".card.textCard.agenda {");
    expect(styles).toContain(".card.textCard.ice {");
    expect(styles).toContain(".card.textCard.program {");
    expect(styles).toContain(".card.textCard.hardware {");
    expect(styles).toContain(".card.textCard.upgrade {");
    const typeAccent = (type: string) => styles.match(new RegExp(`\\.card\\.textCard\\.${type}\\s*\\{[^}]*--text-card-accent:\\s*([^;]+);`))?.[1];
    expect(typeAccent("ice")).toBeTruthy();
    expect(typeAccent("agenda")).toBeTruthy();
    expect(typeAccent("ice")).not.toBe(typeAccent("agenda"));
  });

  it("keeps rule hints visible in compact cards and makes an unavailable image tooltip informative", () => {
    const cardSource = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );
    const styles = readStylesheet(new URL("./globals.css", import.meta.url));

    expect(cardSource).toContain('(!isCompact || displayMode === "compact")');
    expect(cardSource).toMatch(
      /tooltipMode === "image"\s*\? "enhanced"\s*:\s*tooltipMode/u,
    );
    expect(styles).toContain(".card.compactCard .cardRulesPreview {");
    expect(styles).toContain("-webkit-line-clamp: 2;");
  });

  it("uses the card type accent for the readable card tooltip", () => {
    const cardSource = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );
    const styles = readStylesheet(new URL("./globals.css", import.meta.url));

    expect(cardSource).toContain("cardTooltipType-${card.type}");
    expect(styles).toContain(".cardTooltip.cardTooltipType-ice {");
    expect(styles).toMatch(/\.cardTooltip\.cardTooltipType-ice\s*\{[^}]*--card-tooltip-accent:\s*[^;]+;/);
  });

  it("selects card and tooltip text independently", () => {
    const cardSource = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );
    const optionsSource = readFileSync(
      new URL("../features/settings/OptionsPanel.tsx", import.meta.url),
      "utf8",
    );

    expect(cardSource).toContain(
      "title: tooltipTitle, rulesText: tooltipRulesText",
    );
    expect(cardSource).toContain("rulesTextLines(tooltipRulesText).map");
    expect(cardSource).toContain("rulesText={rulesText}");
    expect(optionsSource).toContain('label={t("language")}');
    expect(optionsSource).toContain("language={cardTooltipLanguage}");
  });
});
