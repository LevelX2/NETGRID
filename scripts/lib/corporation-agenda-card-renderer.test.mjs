import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { renderAgendaCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../", import.meta.url);
const manifest = JSON.parse(
  await readFile(
    new URL("data/card-assets/corporation-agendas/cards.images.json", root),
    "utf8",
  ),
);
const catalog = createRuntimeCardsById();
const sets = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};

test("all 47 English Agendas print complete rules, action costs and original advancement/point values", async () => {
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
      const face = await renderAgendaCardSvg(
        page,
        {
          id: `${entry.printingId}-en`,
          title: source.title,
          rulesText: source.text,
          typeLabel: entry.typeLabel,
          sourceSubtypes: source.subtypes,
          advancementRequirement: source.numeric.advancementRequirement,
          points: source.numeric.agendaPoints,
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
      if (entry.cardId === 418) {
        assert.equal(
          (face.svg.match(/data-rule-symbol="action"/gu) ?? []).length,
          2,
        );
        assert.equal(face.layout.lines.length, 1);
      }
      if (entry.cardId === 411)
        assert.equal(
          (face.svg.match(/data-rule-symbol="action"/gu) ?? []).length,
          1,
        );
      if (entry.cardId === 68) {
        assert.equal(entry.header.points, 3);
        assert.ok(source.text.includes("additional 4 agenda points"));
      }
      if ([59, 62, 66].includes(entry.cardId))
        assert.ok(
          face.svg.includes(
            'data-amount="' + (entry.cardId === 62 ? "2" : "1") + '"',
          ),
        );
      await page.setContent(face.svg);
      assert.equal(
        await page.locator("image").getAttribute("preserveAspectRatio"),
        "xMidYMid slice",
      );
      for (const [field, value] of [
        ["cost", entry.header.advancementRequirement],
        ["points", entry.header.points],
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
