import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { cardSvg, geometry, templateCard } from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";

test("PCB Node frames retain all DE/EN rules, artwork bounds and readable field separation", async () => {
  const nodes = Object.values(createRuntimeCardsById()).filter(card => card.setId === "maintenance-window" && card.type === "asset");
  assert.ok(nodes.length > 0);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const source of nodes) for (const locale of ["de", "en"]) {
      const text = source.localizations[locale];
      assert.ok(text?.rulesText, `${source.printingId}: ${locale} text is required`);
      const card = {
        ...templateCard("node"), id: `pcb-${source.engineCardId}-${locale}`,
        title: text.title, typeLabel: "Node", locale, unique: false,
        cost: source.numeric.rezCost, trash: source.numeric.trashCost,
        rulesText: text.rulesText, paragraphs: text.rulesText.split(/\n\s*\n/u),
        ruleGroups: text.rulesText.split(/\n\s*\n/u).map(paragraph => ruleTextGroups(paragraph, {cardTitle: text.title})),
        geometry: geometry("node"),
      };
      let layout = (await layoutCardFaces(page, [card]))[card.id];
      for (const rulesInset of [60, 120, 180, 240, 280]) {
        if (!layout.belowProfileMinimum) break;
        card.geometry = geometry("node", undefined, { rulesInset });
        layout = (await layoutCardFaces(page, [card]))[card.id];
      }
      assert.equal(layout.belowProfileMinimum, false, `${source.printingId} ${locale}`);
      assert.ok(layout.ruleFont >= 28);
      assert.equal([...layout.lines.map(line => line.text), ...(layout.reminder?.lines.map(line => line.text) ?? [])].join("").replace(/\s/gu, ""), text.rulesText.replace(/\s/gu, ""));
      await page.setContent(cardSvg(card, layout, { illustration: "placeholder" }));
      const actual = await page.evaluate(() => {
        const bounds = selector => {
          const {x,y,width,height} = document.querySelector(selector).getBBox();
          return {x,y,width,height};
        };
        return {
          panel: bounds('[data-frame-rules-panel="true"]'),
          type: bounds('[id$="-field-type"]'), rules: bounds('[id$="-field-rules"]'),
          reminder: document.querySelector('[id$="-field-reminder"]') ? bounds('[id$="-field-reminder"]') : null,
          separator: Number(document.querySelector('[id$="-frame-overlay"] circle').getAttribute("cy")),
          pcb: document.querySelectorAll('[data-frame-material="node-pcb"]').length,
        };
      });
      assert.equal(actual.pcb, 1);
      assert.equal(actual.panel.y, card.geometry.art.y + card.geometry.art.h + 32);
      assert.equal(actual.separator, card.geometry.art.y + card.geometry.art.h + 18);
      assert.ok(actual.type.y > actual.panel.y);
      assert.ok(actual.rules.y > actual.type.y + actual.type.height);
      assert.ok(actual.rules.x >= 90 && actual.rules.x + actual.rules.width <= 701);
      assert.ok(actual.rules.y + actual.rules.height <= 999);
      if (actual.reminder) assert.ok(actual.reminder.y + actual.reminder.height <= 999);
    }
  } finally { await browser.close(); }
});
