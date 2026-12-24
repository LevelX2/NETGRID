import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { CardView } from "../features/cards/CardView";
import en from "../messages/en.json";
import { readStylesheet } from "../test-utils/read-stylesheet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globalsCss = readStylesheet(new URL("./globals.css", import.meta.url));
const cardViewSource = readFileSync(
  new URL("../features/cards/CardView.tsx", import.meta.url),
  "utf8",
);

describe("NETGRID card back display", () => {
  it.each([".opponentCueCardBack", ".runnerStackBack"])(
    "keeps the complete bundled back visible for %s",
    (selector) => {
      const rule = cssRule(selector);
      expect(rule).toContain("background-size: cover, contain;");
      expect(rule).toContain("background-position: center, center;");
      expect(rule).toContain("background-repeat: no-repeat, no-repeat;");
    },
  );

  it("renders board backs on a dedicated contained layer", () => {
    const rule = cssRule(".card.hiddenBack .cardBackImage");
    expect(rule).toContain("position: absolute;");
    expect(rule).toContain("background-size: contain;");
    expect(cardViewSource).toContain("cardBackSide = forceCardBack");
    expect(cardViewSource).toContain(
      "className={`cardBackImage ${cardBackSide}CardBackImage`}",
    );
    for (const hiddenSide of ["corp", "runner"] as const) {
      const title = "PRIVATE-SENTINEL-CARD";
      const rulesText = "PRIVATE-SENTINEL-RULE";
      const card = { instanceId: "opaque", known: false, title, rulesText };
      const render = (known: boolean) => renderToStaticMarkup(createElement(IntlProvider, {
        locale: "en", messages: en, timeZone: "UTC",
        children: createElement(CardView, { card: { ...card, known }, displayMode: "text-card", hiddenSide }),
      }));
      const back = render(false);
      expect(back).toContain('data-testid="hidden-card"');
      expect(back).toContain(`${hiddenSide}CardBackImage`);
      expect(back).not.toContain(title);
      expect(back).not.toContain(rulesText);
      const revealed = render(true);
      expect(revealed).toContain('data-testid="known-card"');
      expect(revealed).toContain(title);
    }
  });

  it("uses the two bundled NETGRID backs without an imported card-image route", () => {
    expect(globalsCss).toContain('url("/card-backs/netgrid-runner-back.png")');
    expect(globalsCss).toContain('url("/card-backs/netgrid-corp-back.png")');
    expect(globalsCss).not.toContain("/api/card-images/netgrid-corp-back");
    expect(globalsCss).not.toContain("/api/card-images/netgrid-runner-back");
  });
});

function cssRule(selector: string): string {
  const start = globalsCss.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`CSS-Regel ${selector} fehlt.`);
  const end = globalsCss.indexOf("}", start);
  if (end < 0) throw new Error(`CSS-Regel ${selector} ist unvollständig.`);
  return globalsCss.slice(start, end + 1);
}
