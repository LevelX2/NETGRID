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
        const boxes = await page.evaluate((family) => {
          const box = (element) => {
            if (!element) throw new Error("Missing bound frame element");
            const rect = element.getBBox();
            const matrix = element.getCTM();
            const points = [new DOMPoint(rect.x, rect.y), new DOMPoint(rect.x + rect.width, rect.y),
              new DOMPoint(rect.x, rect.y + rect.height), new DOMPoint(rect.x + rect.width, rect.y + rect.height)]
              .map(point => point.matrixTransform(matrix));
            return { y: Math.min(...points.map(point=>point.y)), bottom: Math.max(...points.map(point=>point.y)) };
          };
          const art = box(document.querySelector('clipPath[id$="-artclip"] rect'));
          const rules = box(document.querySelector('g[id$="-field-rules"]'));
          const base = document.querySelector('g[id$="-frame-base"]');
          const overlay = document.querySelector('g[id$="-frame-overlay"]');
          const panels = [...base.children].filter(element => element.tagName === "path")
            .map(element => ({ element, bounds: box(element) }))
            .filter(({ bounds }) => bounds.y >= art.bottom && bounds.y <= rules.y && bounds.bottom >= rules.bottom)
            .sort((a, b) => (a.bounds.bottom-a.bounds.y)-(b.bounds.bottom-b.bounds.y));
          const divider = family === "resource"
            ? overlay.querySelector('[data-resource-appliance="rounded-bridge"]')
            : [...overlay.children].find(element => element.tagName === "path");
          const fastening = family === "resource"
            ? divider.querySelector("path") : overlay.querySelector("circle");
          const fastener = box(fastening);
          return {
            art, rules, paper: box(panels[0]?.element), divider: box(divider),
            type: box(document.querySelector('g[id$="-field-type"] text')),
            boltY: (fastener.y+fastener.bottom)/2,
          };
        }, family);
        const context = `${family}, inset ${rulesInset}`;
        assert.ok(boxes.divider.y <= boxes.art.bottom && boxes.divider.bottom >= boxes.art.bottom, context);
        assert.ok(boxes.divider.bottom < boxes.type.y, context);
        assert.ok(boxes.paper.y <= boxes.rules.y && boxes.paper.bottom >= boxes.rules.bottom, context);
        assert.ok(boxes.boltY >= boxes.divider.y && boxes.boltY <= boxes.divider.bottom, context);
      }
    }
  } finally {
    await browser.close();
  }
});
