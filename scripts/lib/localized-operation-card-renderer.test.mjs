import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { cardRuleTranslationIssues } from "../../apps/web/i18n/card-rule-translation-validation.ts";
import {
  OPERATION_FRAME_ID,
  renderOperationCardSvg,
} from "./corp-card-renderer.mjs";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const cards = skin.cards.filter((card) => card.type === "operation"),
  catalog = createRuntimeCardsById();
const expected = new Map([
  [493, ["Forderungseinzug", 5]],
  [494, ["Jahresgespräche", 0]],
  [495, ["Verbindungsdatenprüfung", 0]],
  [496, ["Zufallsbeobachtung", 2]],
  [497, ["Kontosperrung", 1]],
  [498, ["Konzern-Detektei", 1]],
  [499, ["Datenpool® von Zetatech", 1]],
  [500, ["Tagschicht", 0]],
  [501, ["Edgerunner-Zeitarbeiter", 1]],
  [502, ["Effizienzexperten", 0]],
]);

test("the first ten original Operations bind canonical German rules, fixed play costs and illustration bytes", async () => {
  assert.deepEqual(
    cards.map((card) => card.cardId),
    [...expected.keys()],
  );
  assert.deepEqual(skin.scope.counts.operation, { expected: 27, actual: 10 });
  assert.equal(skin.scope.actualCount, 231);
  assert.equal(skin.scope.expectedCount, 248);
  const tooltips = JSON.parse(
    await readFile(
      new URL(
        "../../apps/web/i18n/card-rule-translations/originalset-v1.de.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  for (const card of cards) {
    const source = catalog[card.cardId];
    assert.equal(card.frameId, OPERATION_FRAME_ID);
    assert.equal(source.type, "operation");
    assert.equal(card.sourceSetId, "originalset-v1");
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.collectorNumber, source.collectorNumber);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(card.localizedRulesText, tooltips[card.cardId]);
    assert.equal(card.sourceText, source.text);
    assert.deepEqual(
      [card.localizedTitle, card.playCost],
      expected.get(card.cardId),
    );
    assert.equal(source.playCost.kind, "fixed");
    assert.equal(card.playCost, source.playCost.credits);
    assert.equal(card.playCost, source.numeric.cost);
    assert.equal(card.rezCost, null);
    assert.equal(card.trashCost, null);
    assert.deepEqual(card.sourceSubtypes, source.subtypes);
    assert.deepEqual(
      cardRuleTranslationIssues(
        {
          definitionId: card.cardId,
          title: source.title,
          englishRulesText: source.text,
        },
        card.localizedRulesText,
      ),
      [],
      card.printingId,
    );
    const otherTitles = Object.values(catalog)
      .filter((other) => other.catalogCardId !== card.cardId)
      .flatMap((other) => [other.title, other.localizations?.de?.title]);
    assert(
      !otherTitles.includes(card.localizedTitle),
      `German title collision: ${card.localizedTitle}`,
    );
    const bytes = await readFile(new URL(card.art, root));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      card.artGeneration.sha256,
    );
  }
});

test("complete German Operations fit the existing copper frame with visible play costs", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const card of cards) {
      const face = await renderOperationCardSvg(
        page,
        {
          id: card.printingId,
          title: card.localizedTitle,
          rulesText: card.localizedRulesText,
          typeLabel: card.localizedTypeLabel,
          playCost: card.playCost,
          locale: "de",
          footer: `ORIGINALSET / ${card.collectorNumber}`,
        },
        await readFile(new URL(card.art, root)),
      );
      assert(face.svg.includes("operation-copper"));
      assert(face.svg.includes('preserveAspectRatio="xMidYMid slice"'));
      await page.setContent(face.svg);
      assert.equal(
        await page.locator('[id$="-field-cost"] text').first().textContent(),
        String(card.playCost),
      );
      assert.equal(
        await page.locator('[id$="-field-cost"] text').last().textContent(),
        "KOSTEN",
      );
      assert.equal(
        await page
          .locator(
            '[id$="-field-trash"], [id$="-field-strength"], [id$="-field-points"]',
          )
          .count(),
        0,
      );
      assert(face.layout.ruleFont >= 28);
      assert(face.layout.titleFont >= 38);
      assert(face.layout.bottom <= face.layout.limit);
      assert(
        face.layout.lines.every(
          (line) => line.width <= line.availableWidth + 0.01,
        ),
      );
      assert.equal(
        face.layout.lines
          .map((line) => line.text)
          .join("")
          .replace(/\s/gu, ""),
        card.localizedRulesText.replace(/\s/gu, ""),
      );
      const png = await readFile(new URL(card.rendered.full, root));
      assert.equal(png.readUInt32BE(16), 756);
      assert.equal(png.readUInt32BE(20), 1056);
    }
  } finally {
    await browser.close();
  }
});
