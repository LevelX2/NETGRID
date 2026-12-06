import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { renderNodeCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../", import.meta.url);
const manifest = JSON.parse(
  await readFile(
    new URL("data/card-assets/corporation-nodes/cards.images.json", root),
    "utf8",
  ),
);
const catalog = createRuntimeCardsById();
const sets = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};

test("all 56 English Nodes print complete rules, unique reminders, action costs and original rez/trash values", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const entry of manifest.cards) {
      const source = catalog[entry.cardId];
      const art = await readFile(new URL(entry.artwork.file, root));
      assert.equal(
        createHash("sha256").update(art).digest("hex"),
        entry.artwork.sha256,
      );
      assert.equal(
        ruleTextFromGroups(ruleTextGroups(source.text)),
        source.text,
      );
      const face = await renderNodeCardSvg(
        page,
        {
          id: `${entry.printingId}-en`,
          title: source.title,
          rulesText: source.text,
          typeLabel: entry.typeLabel,
          sourceSubtypes: source.subtypes,
          rezCost: source.numeric.rezCost,
          trashCost: source.numeric.trashCost,
          locale: "en",
          footer: `${sets[source.setId]} / ${source.collectorNumber}`,
        },
        art,
      );
      assert(face.svg.includes('data-frame-material="node-pcb"'));
      assert(face.layout.ruleFont >= 28, entry.printingId);
      assert(face.layout.titleFont >= 38, entry.printingId);
      assert(face.layout.bottom <= face.layout.limit);
      assert(
        face.layout.lines.every(
          (line) => line.width <= line.availableWidth + 0.01,
        ),
      );
      assert.equal(
        [...face.layout.lines, ...(face.layout.reminder?.lines ?? [])]
          .map((line) => line.text)
          .join("")
          .replace(/\s/gu, ""),
        source.text.replace(/\s/gu, ""),
        `${source.title}: complete printed rules`,
      );
      if (entry.unique)
        assert(
          face.layout.reminder,
          `${source.title}: complete uniqueness reminder`,
        );
      if (entry.cardId === 555)
        assert.equal(
          (face.svg.match(/data-rule-symbol="action"/gu) ?? []).length,
          3,
        );
      if (entry.cardId === 555)
        assert.equal(
          face.layout.lines.length,
          1,
          "three action costs belong to one ability line",
        );
      if (entry.cardId === 540)
        assert.equal(
          (face.svg.match(/data-rule-symbol="trash"/gu) ?? []).length,
          1,
        );
      if (entry.cardId === 537) assert(face.svg.includes('data-amount="1"'));
      await page.setContent(face.svg);
      assert.equal(
        await page.locator("image").getAttribute("preserveAspectRatio"),
        "xMidYMid slice",
      );
      for (const [field, value] of [
        ["cost", entry.header.rezCost],
        ["trash", entry.header.trashCost],
      ]) {
        assert(
          (
            await page.locator(`[id$="-field-${field}"]`).textContent()
          ).includes(String(value)),
          `${source.title}: ${field}`,
        );
      }
    }
  } finally {
    await browser.close();
  }
});
