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

function sample(id, locale, unique = true) {
  const rulesText = locale === "de" ? "Ziehe eine Karte." : "Draw a card.";
  return {
    ...templateCard("upgrade"),
    id,
    locale,
    unique,
    rulesText,
    paragraphs: [rulesText],
    ruleGroups: [ruleTextGroups(rulesText)],
    geometry: geometry("upgrade"),
  };
}

test("DE/EN unique reminders fit below complete rules and beside the trash field", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const locale of ["de", "en"]) {
      const card = sample(locale, locale),
        plain = { ...card, id: `${locale}-plain`, unique: false },
        layouts = await layoutCardFaces(page, [card, plain]),
        layout = layouts[card.id],
        reminder = layout.reminder;
      assert.ok(reminder);
      assert.ok(reminder.font < layout.ruleFont);
      assert.deepEqual(layout.lines, layouts[plain.id].lines);
      assert.equal(layout.ruleFont, layouts[plain.id].ruleFont);
      assert.equal(layouts[plain.id].reminder, null);
      assert.ok(
        reminder.lines[0].y - reminder.font * 0.84 >= layout.bottom + 18,
      );
      assert.ok(reminder.bottom <= card.geometry.rules.bottom);
      const wording = reminder.lines.map((line) => line.text).join(" ");
      assert.match(
        wording,
        locale === "de" ? /gleichzeitig installiert/ : /installed at a time/,
      );
      assert.doesNotMatch(wording, /Deck|deck/);
      const svg = cardSvg(card, layout, { illustration: "placeholder" });
      await page.setContent(svg);
      const boxes = await page
        .locator('[data-card-reminder="unique"] text')
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const { x, y, width, height } = node.getBBox();
            return { x, y, width, height };
          }),
        );
      for (const box of boxes) {
        assert.ok(box.y > layout.bottom);
        assert.ok(
          box.x + box.width <= 607,
          "reminder must clear the trash housing",
        );
        assert.ok(
          box.y + box.height <= 1000,
          "reminder must stay inside the rules panel",
        );
      }
    }
  } finally {
    await browser.close();
  }
});

test("crowded cards omit only the optional reminder without shrinking or replacing rules", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(),
      card = sample("crowded", "de"),
      plain = { ...card, id: "crowded-plain", unique: false };
    card.geometry.rules.bottom = card.geometry.rules.y + 45;
    const layouts = await layoutCardFaces(page, [card, plain]);
    assert.equal(layouts[card.id].reminder, null);
    assert.equal(layouts[card.id].ruleFont, card.geometry.rules.max);
    assert.deepEqual(layouts[card.id].lines, layouts[plain.id].lines);
    const svg = cardSvg(card, layouts[card.id], {
      illustration: "placeholder",
    });
    assert.doesNotMatch(svg, /data-card-reminder/);
    assert.ok(svg.includes("Ziehe"));
    await assert.rejects(
      layoutCardFaces(page, [
        { ...sample("missing-locale", "de"), locale: undefined },
      ]),
      /Missing unique reminder locale/,
    );
  } finally {
    await browser.close();
  }
});
