import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { renderUpgradeCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../", import.meta.url);
const manifest = JSON.parse(
  await readFile(
    new URL("data/card-assets/corporation-upgrades/cards.images.json", root),
    "utf8",
  ),
);
const catalog = createRuntimeCardsById();
const sets = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};

test("all 44 English Upgrades print complete rules, region reminders and original rez/trash costs", async () => {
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
      const face = await renderUpgradeCardSvg(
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
      assert(face.svg.includes('data-frame-material="brushed-silver"'));
      assert(face.svg.includes('data-frame-detail="upgrade-device-housings"'));
      const region = source.subtypes.includes("region");
      assert.equal(face.layout.reminder?.kind === "region", region);
      if (region) {
        const note = face.layout.reminder;
        assert(note.font < face.layout.ruleFont && note.font <= 26);
        assert.match(note.fontFamily, /serif/u);
        assert.equal(note.italic, false);
        assert(
          note.lines[0].y - note.font * 0.84 >= face.layout.bottom + 17.99,
        );
        assert(note.bottom <= face.layout.limit);
        assert(
          note.lines.every((line) => line.width <= line.availableWidth + 0.01),
        );
      }
      if ([26, 28, 129].includes(entry.cardId))
        assert.equal(
          (face.svg.match(/data-rule-symbol="trash"/gu) ?? []).length,
          1,
        );
      if (entry.cardId === 582)
        assert.equal(
          (face.svg.match(/data-rule-symbol="subroutine"/gu) ?? []).length,
          1,
        );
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
