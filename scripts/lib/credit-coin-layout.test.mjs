import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import {
  gridmarkSymbolSvg,
  ruleTextGroups,
  ruleTextFromGroups,
} from "./card-rule-symbols.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { SENTRY_GEOMETRY } from "./sentry-card-renderer.mjs";

test("zero, single, multiple and variable credits retain their complete canonical amounts", () => {
  const text =
    "0 Credits; 1 credit; 12 Credits; X credits. Credits remain prose.";
  const groups = ruleTextGroups(text);
  assert.equal(ruleTextFromGroups(groups), text);
  assert.deepEqual(
    groups
      .flatMap((group) => group.items)
      .filter((item) => item.symbol === "gridmark")
      .map((item) => item.amount),
    [0, 1, 12, "X"],
  );
  for (const invalid of [-1, undefined, "<bad>"])
    assert.throws(
      () => gridmarkSymbolSvg(0, 0, 64, invalid),
      /requires its complete/,
    );
});

test("every amount is centered and fully enclosed by one round coin", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const outlined of [false, true]) {
      for (const amount of [0, 1, 2, 12, 123, "X"]) {
        await page.setContent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">${gridmarkSymbolSvg(12, 12, 64, amount, outlined)}</svg>`,
        );
        const actual = await page.evaluate(() => {
          const group = document.querySelector('[data-card-symbol="credit"]');
          const coin = group.querySelector("circle");
          const number = group.querySelector("text");
          const { x, y, width, height } = number.getBBox();
          return {
            count: group.querySelectorAll("text").length,
            label: number.textContent,
            style: group.getAttribute("data-credit-style"),
            numberFill: number.getAttribute("fill"),
            coinFill: coin.getAttribute("fill"),
            cx: coin.cx.baseVal.value,
            cy: coin.cy.baseVal.value,
            r: coin.r.baseVal.value,
            box: { x, y, width, height },
          };
        });
        assert.equal(actual.count, 1);
        assert.equal(actual.label, String(amount));
        assert.equal(actual.style, "matte-black");
        assert.equal(actual.coinFill, "#141719");
        assert.equal(actual.numberFill, "#f5f5ee");
        const { x, y, width, height } = actual.box;
        assert.ok(Math.abs(x + width / 2 - actual.cx) < 1);
        assert.ok(Math.abs(y + height / 2 - actual.cy) < 1);
        for (const [px, py] of [
          [x, y],
          [x + width, y],
          [x, y + height],
          [x + width, y + height],
        ])
          assert.ok(
            Math.hypot(px - actual.cx, py - actual.cy) < actual.r,
            "all digits must fit inside the round coin",
          );
      }
    }
  } finally {
    await browser.close();
  }
});

test("Sentry subroutine continuations share a hanging text column and flow around left strength", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const rulesText =
      "→ " +
      "The Runner loses 2 credits unless they end the run. ".repeat(12).trim();
    const card = {
      id: "sentry-flow",
      title: "Sentry",
      typeLabel: "Ice-Sentry",
      rulesText,
      ruleGroups: [ruleTextGroups(rulesText)],
      geometry: structuredClone(SENTRY_GEOMETRY),
    };
    const layout = (await layoutCardFaces(page, [card]))[card.id];
    const first = layout.lines[0];
    const textStart = first.items.find((item) => item.kind === "text").x;
    assert.ok(layout.lines.length > 3);
    const next = layout.lines[1];
    assert.equal(next.left, textStart);
    assert.ok(
      layout.lines.some((line) => line.left > textStart + 20),
      "late lines must move around the strength circle",
    );
    assert.ok(
      layout.lines.every((line) => line.width <= line.availableWidth + 0.01),
    );
    assert.equal(layout.lines.map((line) => line.text).join(" "), rulesText);
  } finally {
    await browser.close();
  }
});
