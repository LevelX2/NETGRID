import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { renderIceCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../", import.meta.url);
const manifest = JSON.parse(
  await readFile(
    new URL("data/card-assets/corporation-ice/cards.images.json", root),
    "utf8",
  ),
);
const catalog = createRuntimeCardsById();
const sets = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};
const quotedSubroutines = new Map([
  [80, 0],
  [82, 0],
  [84, 0],
  [85, 1],
  [89, 0],
  [92, 0],
  [94, 0],
  [486, 1],
]);

test("all 106 English ICE print every native subroutine, readable values and the original frame/artwork", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const entry of manifest.cards) {
      const source = catalog[entry.cardId];
      const { cardSpec } = await import(
        new URL(
          `packages/cards/src/specs/${source.setId}/${entry.printingId}.card-spec.ts`,
          root,
        )
      );
      const art = await readFile(new URL(entry.artwork.file, root));
      assert.equal(
        createHash("sha256").update(art).digest("hex"),
        entry.artwork.sha256,
      );
      assert.equal(
        ruleTextFromGroups(ruleTextGroups(source.text)),
        source.text,
      );
      const face = await renderIceCardSvg(
        page,
        {
          id: `${entry.printingId}-en`,
          title: source.title,
          rulesText: source.text,
          typeLabel: entry.typeLabel,
          iceKind: entry.frame.subtype,
          rezCost: source.numeric.rezCost,
          strength: entry.header.strength,
          locale: "en",
          footer: `${sets[source.setId]} / ${source.collectorNumber}`,
        },
        art,
      );
      assert(face.layout.ruleFont >= 28, entry.printingId);
      assert(face.layout.titleFont >= 38, entry.printingId);
      assert(face.layout.bottom <= face.layout.limit);
      if (entry.cardId === 83) assert(face.svg.includes('data-amount="X"'));
      if (entry.cardId === 86) assert(face.svg.includes('data-amount="1"'));
      assert(
        face.layout.lines.every(
          (line) => line.width <= line.availableWidth + 0.01,
        ),
      );
      const markers = (face.svg.match(/data-rule-symbol="subroutine"/gu) ?? [])
        .length;
      const references = (face.svg.match(/data-rule-reference="true"/gu) ?? [])
        .length;
      if (quotedSubroutines.has(entry.cardId)) {
        assert.equal(references, 1, `${source.title}: quoted subroutine`);
        assert.equal(markers - references, quotedSubroutines.get(entry.cardId));
      } else {
        assert(
          Array.isArray(cardSpec.engine.printedSubroutines),
          `${source.title}: missing printed native subroutines`,
        );
        assert.equal(
          references,
          0,
          `${source.title}: unexpected quoted subroutine`,
        );
        assert.equal(
          markers,
          cardSpec.engine.printedSubroutines.length,
          `${source.title}: actual native subroutines`,
        );
      }
      await page.setContent(face.svg);
      assert.equal(
        await page.locator("image").getAttribute("preserveAspectRatio"),
        "xMidYMid slice",
      );
      for (const [field, value] of [
        ["cost", entry.header.rezCost],
        ["strength", entry.header.strength],
      ]) {
        assert(
          (
            await page.locator(`[id$="-field-${field}"]`).textContent()
          ).includes(String(value)),
          `${source.title}: ${field}`,
        );
      }
      const type = await page
        .locator('[id$="-field-type"] text')
        .evaluate((node) => ({
          width: node.getBBox().width,
          text: node.textContent,
        }));
      assert.equal(type.text, entry.typeLabel);
      assert(type.width <= (entry.frame.subtype === "sentry" ? 598 : 280) + 1);
    }
  } finally {
    await browser.close();
  }
});
