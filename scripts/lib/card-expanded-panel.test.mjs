import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { cardSvg, geometry, templateCard } from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";

test("expanded rule panels keep the image, divider, bolts and printed type aligned", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent("<html><body></body></html>");
    for (const family of ["hardware", "node", "program", "resource"]) {
      for (const rulesInset of [0, 120]) {
        const rulesText = "Die Karte bleibt lesbar.";
        const card = {
          ...templateCard(family), id: `expanded-${family}-${rulesInset}`,
          unique: false, rulesText, paragraphs: [rulesText],
          ruleGroups: [ruleTextGroups(rulesText)],
          geometry: geometry(family, undefined, { rulesInset }),
        };
        const layout = (await layoutCardFaces(page, [card]))[card.id];
        await page.setContent(cardSvg(card, layout, { illustration: "placeholder" }));
        const boxes = await page.evaluate(() => {
          const box = (selector) => {
            const rect = document.querySelector(selector).getBBox();
            return { y: rect.y, bottom: rect.y + rect.height };
          };
          const bolt = document.querySelector('g[id$="-frame-overlay"] > circle');
          return {
            art: box('clipPath[id$="-artclip"] rect'),
            paper: box('g[id$="-frame-base"] > rect:last-child'),
            divider: box('g[id$="-frame-overlay"] > rect:first-child'),
            type: box('g[id$="-field-type"] text'),
            rules: box('g[id$="-field-rules"]'),
            boltY: Number(bolt.getAttribute("cy")),
          };
        });
        const context = `${family}, inset ${rulesInset}`;
        assert.ok(boxes.divider.y <= boxes.art.bottom && boxes.divider.bottom >= boxes.art.bottom, context);
        assert.ok(boxes.divider.bottom < boxes.type.y, context);
        assert.ok(boxes.paper.y <= boxes.type.y && boxes.paper.bottom >= boxes.rules.bottom, context);
        assert.ok(boxes.boltY >= boxes.divider.y && boxes.boltY <= boxes.divider.bottom, context);
      }
    }
  } finally {
    await browser.close();
  }
});
