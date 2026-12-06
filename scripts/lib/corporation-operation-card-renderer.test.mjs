import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { getPublicCardView } from "../../packages/cards/src/server/index.ts";
import { renderOperationCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../", import.meta.url);
const manifest = JSON.parse(
  await readFile(
    new URL("data/card-assets/corporation-operations/cards.images.json", root),
    "utf8",
  ),
);
const catalog = createRuntimeCardsById();
const sets = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};

test("all 38 English Operations print complete rules, flavor text and original fixed/zero/X play costs", async () => {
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
      const face = await renderOperationCardSvg(
        page,
        {
          id: `${entry.printingId}-en`,
          title: source.title,
          rulesText: source.text,
          typeLabel: entry.typeLabel,
          sourceSubtypes: source.subtypes,
          playCost: entry.header.playCost,
          ...(entry.flavorText === undefined
            ? {}
            : { flavorText: entry.flavorText }),
          locale: "en",
          footer: `${sets[source.setId]} / ${source.collectorNumber}`,
        },
        art,
      );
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
      assert(face.svg.includes("operation-copper"));
      await page.setContent(face.svg);
      const flavor = getPublicCardView(entry.cardId).flavorText;
      if (flavor !== undefined) {
        assert.equal(entry.flavorText, flavor);
        assert.equal(
          (
            await page.locator('[data-field="flavor"] text').allTextContents()
          ).join(" "),
          flavor.replace(/\s+/gu, " "),
        );
        assert(face.layout.flavor.font < face.layout.ruleFont);
        assert.equal(
          await page
            .locator('[data-field="flavor"]')
            .evaluate((n) => getComputedStyle(n).fontStyle),
          "italic",
        );
      }
      assert.equal(
        await page.locator("image").getAttribute("preserveAspectRatio"),
        "xMidYMid slice",
      );
      for (const [field, value] of [["cost", entry.header.playCost]]) {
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
