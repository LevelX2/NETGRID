import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";
import {
  cardSvg,
  geometry,
  templateCard,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";

const sample = (id, family, rulesText) => ({
  ...templateCard(family),
  id,
  title: "Boreas",
  typeLabel: family === "ice" ? "Ice-Wall" : "Upgrade",
  rulesText,
  paragraphs: rulesText.split(/\n\s*\n/u),
  ruleGroups: rulesText.split(/\n\s*\n/u).map((text) => ruleTextGroups(text)),
  geometry: geometry(family),
});

test("only subroutine line markers become hooked arrows, preserving canonical wording", () => {
  const text = "→ End the run.\n→ Gain 1 credit.\n\nStrength 1 → 3.",
    groups = ruleTextGroups(text);
  assert.equal(ruleTextFromGroups(groups), text);
  assert.deepEqual(
    groups.flatMap((group) =>
      group.items
        .filter((item) => item.symbol === "subroutine" || item.text === "→")
        .map((item) => [
          group.leadingWhitespace,
          item.kind,
          item.symbol ?? item.text,
          item.amount ?? null,
          item.raw,
        ]),
    ),
    [
      ["", "symbol", "subroutine", 1, "→"],
      ["\n", "symbol", "subroutine", 1, "→"],
      [" ", "text", "→", null, "→"],
    ],
  );
});

test("canonical original-set subroutine and bracket-credit tokens print as symbols without rewriting source text", () => {
  const text =
    "*Trace 5 – Pay [1].\n[Subroutine] Gain [12].\n-> Pay [0].\n→ Pay [X].\n\nStrength 1 * 3 and inline [Subroutine] stay plain.";
  const groups = ruleTextGroups(text);
  assert.equal(ruleTextFromGroups(groups), text);
  const symbols = groups
    .flatMap((group) => group.items)
    .filter((item) => item.symbol);
  assert.equal(groups[0].items.length, 1);
  assert.equal(groups[0].items[0].symbol, "subroutine");
  assert.equal(groups[1].raw, "Trace");
  assert.equal(
    symbols.filter((item) => item.symbol === "subroutine").length,
    4,
  );
  assert.deepEqual(
    symbols
      .filter((item) => item.symbol === "gridmark")
      .map((item) => item.amount),
    [1, 12, 0, "X"],
  );
  assert(groups.some((group) => group.items.some((item) => item.text === "*")));
  assert(
    groups.some((group) =>
      group.items.some((item) => item.text === "[Subroutine]"),
    ),
  );
});

test("DE/EN subtype emphasis follows original typography without bold prose or card self-names", () => {
  for (const [title, text, expected] of [
    [
      "Composite Wall",
      "Composite Wall breaks a code gate or wall subroutine. Trace 4. If the trace succeeds, the Runner ends the run.",
      ["code", "gate", "wall", "Trace"],
    ],
    [
      "Verbundwall",
      "Verbundwall erhält +2 Stärke gegen Wall-ICE und Code-Gate-ICE. Führe Trace 4 durch. Ist der Trace erfolgreich, endet der Run.",
      ["Wall", "Code-Gate", "Trace"],
    ],
  ]) {
    const groups = ruleTextGroups(text, { cardTitle: title });
    assert.equal(ruleTextFromGroups(groups), text);
    assert.deepEqual(
      groups
        .flatMap((group) => group.items)
        .filter((item) => item.bold)
        .map((item) => item.text),
      expected,
    );
  }
});

test("quoted subroutines remain inline references and variable Trace values retain emphasis", async () => {
  const text =
    "*Trace X – Beende den Run.\n\n[2]: Erhalte eine „*Beende den Run“-Subroutine.";
  const groups = ruleTextGroups(text);
  assert.equal(ruleTextFromGroups(groups), text);
  const symbols = groups
    .flatMap((group) => group.items)
    .filter((item) => item.symbol === "subroutine");
  assert.equal(symbols.length, 2);
  assert.equal(symbols.filter((item) => item.reference).length, 1);
  assert(
    groups
      .flatMap((group) => group.items)
      .some((item) => item.text === "Trace" && item.bold),
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const card = {
      ...sample("quoted", "ice", text),
      iceKind: "sentry",
      geometry: geometry("ice", "sentry"),
    };
    const layout = (await layoutCardFaces(page, [card]))[card.id];
    const line = layout.lines.find((line) =>
      line.items.some((item) => item.reference),
    );
    assert(line.items.some((item) => item.text === "Erhalte"));
    const svg = cardSvg(card, layout, { illustration: "placeholder" });
    assert.equal((svg.match(/data-rule-reference="true"/g) ?? []).length, 1);
  } finally {
    await browser.close();
  }
});

test("Wall and Code Gate artwork fills the shaded recesses while the rule column stays clear", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const iceKind of ["wall", "code_gate"]) {
      const card = { ...sample("ice-edge", "ice", "→ End the run."), iceKind };
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      const artDataUrl = await page.evaluate(() => document.createElement("canvas").toDataURL());
      await page.setContent(cardSvg(card, layout, { illustration: "generated", artDataUrl }));
      const result = await page.evaluate(() => {
        const clip = document.querySelector('clipPath[id$="-artclip"] path');
        const image = document.querySelector('g[id$="-artwork"] image').getBBox();
        const shadow = document.querySelector('g[id$="-frame-overlay"] path[filter]');
        const inside = (x, y) => clip.isPointInFill(new DOMPoint(x, y));
        return {
          fillsNotches: [290, 530, 770].every((y) => inside(362, y) && !inside(346, y)),
          insetBetweenNotches: !inside(362, 400),
          coversClip: image.x <= clip.getBBox().x,
          matchesShadow: clip.getAttribute("d").startsWith(shadow.getAttribute("d")),
          hasLock: !!document.querySelector("[data-ice-lower-panel] [data-code-gate-lock]"),
        };
      });
      assert.deepEqual(result, {
        fillsNotches: true,
        insetBetweenNotches: true,
        coversClip: true,
        matchesShadow: true,
        hasLock: iceKind === "code_gate",
      });
    }
  } finally {
    await browser.close();
  }
});

test("Wall and Code Gate use distinct lower panels and tightly set subtype headings", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const panels = [];
    for (const [iceKind, typeLabel] of [
      ["wall", "Ice-Wall"],
      ["code_gate", "Ice-Code Gate"],
    ]) {
      const card = {
        ...sample(iceKind, "ice", "→ End the run."),
        iceKind,
        typeLabel,
      };
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      await page.setContent(
        cardSvg(card, layout, { illustration: "placeholder" }),
      );
      const actual = await page.evaluate(() => {
        const type = document.querySelector('[id$="-field-type"] text');
        const panel = document.querySelector("[data-ice-lower-panel]");
        return {
          width: type.getBBox().width,
          label: type.textContent,
          tracking: getComputedStyle(type).letterSpacing,
          kind: panel.getAttribute("data-ice-lower-panel"),
          panel: panel.innerHTML,
        };
      });
      assert.equal(actual.label, typeLabel);
      assert.ok(actual.width < (iceKind === "wall" ? 160 : 235));
      assert.equal(actual.tracking, "-0.3px");
      assert.equal(actual.kind, iceKind);
      panels.push(actual.panel);
      assert.throws(
        () => cardSvg({ ...card, iceKind: undefined }, layout),
        /Missing or invalid ICE frame subtype/,
      );
    }
    assert.notEqual(panels[0], panels[1]);
  } finally {
    await browser.close();
  }
});

test("bold keyword widths are measured in the same weight that the final SVG prints", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const family of ["ice", "icebreaker"]) {
      const card = sample(
        `emphasis-${family}`,
        family,
        "Break a code gate or wall subroutine. Trace 4. If the trace is successful, the Runner ends the run.",
      );
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      await page.setContent(
        cardSvg(card, layout, { illustration: "placeholder" }),
      );
      const boxes = await page
        .locator('[id$="-field-rules"] text')
        .evaluateAll((nodes) =>
          nodes.map((node) => ({
            text: node.textContent,
            weight: getComputedStyle(node).fontWeight,
            width: node.getBBox().width,
            advance: node.getComputedTextLength(),
            x: node.getBBox().x,
          })),
        );
      const printed = layout.lines.flatMap((line) =>
        line.items
          .filter((item) => item.kind === "text")
          .map((item) => ({
            ...item,
            right: card.geometry.rules.x + line.availableWidth,
          })),
      );
      assert.equal(boxes.length, printed.length);
      for (let i = 0; i < boxes.length; i++) {
        assert.equal(boxes[i].weight, printed[i].bold ? "700" : "400");
        assert.ok(
          Math.abs(boxes[i].advance - printed[i].width) < 0.1,
          JSON.stringify({ family, actual: boxes[i], planned: printed[i] }),
        );
        assert.ok(boxes[i].x + boxes[i].width <= printed[i].right + 1);
      }
    }
  } finally {
    await browser.close();
  }
});

test("ICE types and complete rules use a compact measured column with separate subroutine lines", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(),
      card = sample(
        "ice-columns",
        "ice",
        "Solange Boreas das äußerste ICE seines Datenforts ist, hat es +2 Stärke.\n\n→ Wähle einen Modus:\n• Beende den Run.\n• Der Runner verliert 1 Credit.\n→ Beende den Run.",
      ),
      layout = (await layoutCardFaces(page, [card]))[card.id];
    await page.setContent(
      cardSvg(card, layout, { illustration: "placeholder" }),
    );
    const boxes = await page.evaluate(() => {
      const bounds = (selector) =>
        [...document.querySelectorAll(selector)].map((node) => {
          const { x, y, width, height } = node.getBBox();
          const matrix = node.getCTM();
          const a = new DOMPoint(x, y).matrixTransform(matrix);
          const b = new DOMPoint(x + width, y + height).matrixTransform(matrix);
          return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
        });
      return {
        type: bounds('[id$="-field-type"] text')[0],
        rules: bounds('[id$="-field-rules"] text'),
        subroutines: bounds('[data-rule-symbol="subroutine"]'),
        strength: document
          .querySelector('[id$="-field-strength"] text')
          .getAttribute("transform"),
      };
    });
    assert.ok(
      layout.ruleFont > 31,
      "the short canonical text should use the larger profile",
    );
    const first = boxes.rules[0];
    assert.ok(first.y >= boxes.type.y + boxes.type.height);
    assert.ok(first.y - (boxes.type.y + boxes.type.height) < 20);
    for (const box of boxes.rules) {
      assert.ok(box.x >= card.geometry.rules.x - 1);
      assert.ok(
        box.x + box.width <= 347,
        "measuring and printing must use the same narrow font",
      );
      assert.ok(box.y + box.height <= card.geometry.rules.bottom);
    }
    assert.equal(boxes.subroutines.length, 2);
    const subroutineLines = layout.lines.filter((line) =>
      line.items.some((item) => item.symbol === "subroutine"),
    );
    assert.equal(subroutineLines.length, 2);
    assert.ok(
      subroutineLines.every((line) => line.items[0].symbol === "subroutine"),
    );
    assert.equal(
      layout.lines.filter((line) => line.items[0].text === "•").length,
      2,
    );
    assert.equal(boxes.strength, "rotate(90 116 946)");
  } finally {
    await browser.close();
  }
});

test("DE/EN ICE faces share black credits, plain head costs and identical rotated strength fields", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const strengths = [];
    for (const locale of ["de", "en"])
      for (const iceKind of ["wall", "code_gate", "sentry"]) {
        const rulesText =
          locale === "de"
            ? "→ Der Runner verliert 2 Credits."
            : "→ The Runner loses 2 credits.";
        const card = {
          ...sample(`${iceKind}-${locale}`, "ice", rulesText),
          iceKind,
          typeLabel: {
            wall: "Ice-Wall",
            code_gate: "Ice-Code Gate",
            sentry: "Ice-Sentry",
          }[iceKind],
          locale,
          cost: 3,
          strength: 4,
          geometry: geometry("ice", iceKind),
        };
        const layout = (await layoutCardFaces(page, [card]))[card.id];
        await page.setContent(
          cardSvg(card, layout, { illustration: "placeholder" }),
        );
        const actual = await page.evaluate(() => {
          const badge = document.querySelector(
            '[data-card-field="ice-strength"]',
          );
          const ring = badge.querySelector(":scope > circle");
          const number = badge.querySelector(":scope > text");
          const coin = document.querySelector(
            '[id$="-field-rules"] [data-card-symbol="credit"]',
          );
          const head = document.querySelector('[id$="-field-cost"]');
          return {
            strength: {
              cx: ring.cx.baseVal.value,
              cy: ring.cy.baseVal.value,
              radius: ring.r.baseVal.value,
              fontSize: number.getAttribute("font-size"),
              rotation: number.getAttribute("transform"),
              value: number.textContent,
            },
            creditStyle: coin.getAttribute("data-credit-style"),
            creditAmount: coin.querySelector("text").textContent,
            creditFill: coin.querySelector("text").getAttribute("fill"),
            headCoin: !!head.querySelector('[data-card-symbol="credit"]'),
            headCost: head.querySelector("text").textContent,
          };
        });
        assert.equal(actual.creditStyle, "matte-black");
        assert.equal(actual.creditAmount, "2");
        assert.equal(actual.creditFill, "#f5f5ee");
        assert.equal(actual.headCoin, false);
        assert.equal(actual.headCost, "3");
        assert.equal(actual.strength.radius, 64);
        assert.equal(actual.strength.fontSize, "64");
        assert.equal(actual.strength.rotation, "rotate(90 116 946)");
        strengths.push(actual.strength);
        if (iceKind === "sentry")
          assert.ok(
            card.geometry.art.y + card.geometry.art.h < card.geometry.type.y,
          );
      }
    assert.ok(
      strengths.every(
        (field) => JSON.stringify(field) === JSON.stringify(strengths[0]),
      ),
    );
  } finally {
    await browser.close();
  }
});

test("short rules grow while long rules fit completely across ICE and other card types", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const family of ["ice", "upgrade"]) {
      const short = sample(`${family}-short`, family, "Draw a card."),
        long = sample(
          `${family}-long`,
          family,
          "Draw a card and pay 2 credits. ".repeat(28).trim(),
        ),
        layouts = await layoutCardFaces(page, [short, long]);
      assert.ok(layouts[short.id].ruleFont > 31);
      assert.ok(layouts[long.id].ruleFont < layouts[short.id].ruleFont);
      const topEdges = [];
      for (const card of [short, long]) {
        const layout = layouts[card.id];
        assert.ok(layout.bottom <= layout.limit);
        assert.ok(
          layout.lines.every(
            (line) => line.width <= line.availableWidth + 0.01,
          ),
        );
        assert.equal(
          layout.lines.map((line) => line.text).join(" "),
          card.rulesText,
        );
        await page.setContent(
          cardSvg(card, layout, { illustration: "placeholder" }),
        );
        topEdges.push(
          await page
            .locator('[id$="-field-rules"] text')
            .first()
            .evaluate((node) => node.getBBox().y),
        );
      }
      assert.ok(
        Math.abs(topEdges[0] - topEdges[1]) < 1,
        "smaller type must retain the tight heading gap",
      );
    }
  } finally {
    await browser.close();
  }
});
