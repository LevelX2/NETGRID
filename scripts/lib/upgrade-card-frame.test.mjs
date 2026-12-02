import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import {
  cardSvg,
  geometry,
  templateCard,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";

test("upgrade rules retain the standard illustration, prominent type heading and black credit amount", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const rulesText =
      "Beim Rezzen wähle Wall, Sentry oder Code Gate. ICE dieser Sorte auf diesem Fort kostet dich beim Rezzen 2 Credits weniger.";
    const card = {
      ...templateCard("upgrade"),
      id: "upgrade-regression",
      title: "Kalibrierstation",
      typeLabel: "Upgrade",
      locale: "de",
      rulesText,
      paragraphs: [rulesText],
      ruleGroups: [ruleTextGroups(rulesText)],
      geometry: geometry("upgrade"),
    };
    const layout = (await layoutCardFaces(page, [card]))[card.id];
    assert.equal(layout.belowProfileMinimum, false);
    assert.ok(layout.typeFont > layout.ruleFont);
    assert.equal(card.geometry.art.h, 528);
    const svg = cardSvg(card, layout, { illustration: "placeholder" });
    await page.setContent(svg);
    const visible = await page.evaluate(() => {
      const type = document.querySelector('[id$="-field-type"] text').getBBox();
      const firstRule = document
        .querySelector('[id$="-field-rules"] text')
        .getBBox();
      const coin = document.querySelector('[data-card-symbol="credit"]');
      const number = coin.querySelector("text");
      return {
        typeBottom: type.y + type.height,
        ruleTop: firstRule.y,
        label: number.textContent,
        numberFill: number.getAttribute("fill"),
        faceFill: coin.querySelector("circle").getAttribute("fill"),
        style: coin.dataset.creditStyle,
        goldCoins: document.querySelectorAll('[data-credit-style="gold"]')
          .length,
        devices: document.querySelectorAll(
          '[data-frame-detail="upgrade-device-housings"]',
        ).length,
      };
    });
    assert.ok(visible.typeBottom < visible.ruleTop);
    assert.equal(visible.label, "2");
    assert.equal(visible.style, "matte-black");
    assert.equal(visible.faceFill, "#141719");
    assert.equal(visible.numberFill, "#f5f5ee");
    assert.equal(visible.goldCoins, 0);
    assert.equal(visible.devices, 1);
  } finally {
    await browser.close();
  }
});
