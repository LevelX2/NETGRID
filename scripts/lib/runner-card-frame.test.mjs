import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "@playwright/test";
import { cardSvg, geometry, normalCardGeometry, templateCard, WIDTH, HEIGHT } from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import { RUNNER_FRAME_PROFILES, runnerStrengthFieldSvg } from "./runner-card-frame.mjs";

let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { await browser?.close(); });

for (const family of Object.keys(RUNNER_FRAME_PROFILES)) {
  test(`the normal ${family} renderer uses its native dark frame without covering rules`, async () => {
    const page = await browser.newPage();
    try {
      await page.setContent("<html><body></body></html>");
      const card = {
        ...templateCard(family), id: `runner-${family}`, locale: "de",
        title: "Rahmenprobe", cost: 2, strength: family === "icebreaker" ? 3 : null,
        rulesText: "2 Credits: Ziehe 1 Karte.",
        paragraphs: ["2 Credits: Ziehe 1 Karte."],
        ruleGroups: [ruleTextGroups("2 Credits: Ziehe 1 Karte.")],
        geometry: geometry(family),
      };
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      const svg = cardSvg(card, layout, { mode: "blueprint" });
      await page.setContent(svg);
      const result = await page.evaluate(() => {
        const bounds = (selector) => {
          const box = document.querySelector(selector).getBBox();
          return { x: box.x, y: box.y, right: box.x + box.width, bottom: box.y + box.height };
        };
        const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
        const missingReferences = [...document.querySelectorAll("[fill],[stroke],[clip-path]")].flatMap((node) =>
          ["fill", "stroke", "clip-path"].flatMap((name) => {
            const ref = /^url\(#(.+)\)$/.exec(node.getAttribute(name) ?? "");
            return ref && !document.getElementById(ref[1]) ? [ref[1]] : [];
          }),
        );
        return {
          families: [...document.querySelectorAll("[data-runner-family]")].map((node) => node.dataset.runnerFamily),
          base: bounds('[id$="-frame-base"]'), overlay: bounds('[id$="-frame-overlay"]'),
          rules: bounds('[id$="-field-rules"]'),
          strength: document.querySelector('[id$="-field-strength"]')?.textContent,
          rulesColour: document.querySelector('[id$="-field-rules"]').getAttribute("fill"),
          duplicateIds: ids.filter((id, index) => ids.indexOf(id) !== index), missingReferences,
        };
      });
      assert.deepEqual(result.families, [family, family]);
      assert.deepEqual(result.duplicateIds, []);
      assert.deepEqual(result.missingReferences, []);
      assert.equal(result.rulesColour, RUNNER_FRAME_PROFILES[family].ink);
      assert.ok(result.rules.y > 660, "The first rule line must clear the type strip and its separator.");
      assert.ok(result.rules.right <= card.geometry.rules.x + card.geometry.rules.width);
      assert.ok(result.rules.bottom <= card.geometry.rules.bottom);
      for (const bounds of [result.base, result.overlay]) {
        assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.right <= WIDTH && bounds.bottom <= HEIGHT, JSON.stringify(bounds));
      }
      if (family === "icebreaker") assert.match(result.strength, /STÄRKE3/);
      else assert.equal(result.strength, undefined);
    } finally { await page.close(); }
  });
}

test("the shared Icebreaker dial localizes and safely prints its value", () => {
  for (const [locale, label] of Object.entries({ de: "STÄRKE", en: "STRENGTH", fr: "FORCE" }))
    assert.ok(runnerStrengthFieldSvg(4, locale).includes(`>${label}</text>`));
  assert.ok(runnerStrengthFieldSvg("<", "en").includes("&lt;"));
  assert.throws(() => runnerStrengthFieldSvg(4, "xx"), /Unsupported Runner strength locale/);
});

test("existing long Runner printings keep their language-bound picture/text boundaries", () => {
  const de = normalCardGeometry(644, "hardware", "wall", "de");
  const en = normalCardGeometry(644, "hardware", "wall", "en");
  assert.equal(de.art.y + de.art.h, 450);
  assert.equal(en.art.y + en.art.h, 510);
  assert.equal(de.rules.y, 574);
  assert.equal(en.rules.y, 634);
  assert.throws(() => normalCardGeometry(644, "hardware"), /Missing fixed Runner printing profile/);
  assert.throws(() => normalCardGeometry(644, "program", "wall", "de"), /Missing fixed Runner printing profile/);
});
