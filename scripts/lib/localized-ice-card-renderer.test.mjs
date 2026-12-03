import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { cardRuleTranslationIssues } from "../../apps/web/i18n/card-rule-translation-validation.ts";
import { ICE_FRAME_ID, renderIceCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const catalog = createRuntimeCardsById();
const cards = skin.cards.filter((card) => card.type === "ice");
const expected = new Map([
  [433, ["Aspisviper", 4, 4, "sentry", 1]],
  [434, ["Kugel und Kette", 2, 5, "code_gate", 1]],
  [435, ["Banpei", 4, 0, "sentry", 2]],
  [436, ["Bolter-Batterie", 7, 4, "sentry", 2]],
  [437, ["Großer Hund", 0, 4, "sentry", 1]],
  [438, ["Kleiner Hund", 0, 5, "sentry", 1]],
  [439, ["Cerberus", 11, 5, "sentry", 3]],
  [440, ["Aschenputtel", 8, 6, "sentry", 1]],
  [441, ["Codeleiche", 10, 5, "sentry", 3]],
  [442, ["Kortexscanner", 7, 3, "code_gate", 3]],
]);
const presentation = (card) => ({
  id: card.printingId,
  title: card.localizedTitle,
  rulesText: card.localizedRulesText,
  typeLabel: card.localizedTypeLabel,
  iceKind: card.frameSubtype,
  rezCost: card.rezCost,
  strength: card.strength,
  locale: "de",
  footer: `ORIGINALSET / ${card.printingId.split("_")[2]}`,
});

test("the first ten original ICE bind canonical German rules, original values and generated artwork", async () => {
  assert.deepEqual(
    cards.slice(0, 10).map((card) => card.cardId),
    [...expected.keys()],
  );
  assert.deepEqual(skin.scope.counts.ice, {
    expected: 60,
    actual: cards.length,
  });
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
    assert.equal(card.frameId, ICE_FRAME_ID);
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(card.localizedRulesText, tooltips[card.cardId]);
    assert.equal(card.sourceText, source.text);
    assert.deepEqual(card.sourceSubtypes, source.subtypes);
    assert.equal(card.rezCost, source.numeric.rezCost);
    assert.equal(card.strength, source.numeric.strength);
    assert.deepEqual(
      cardRuleTranslationIssues(
        {
          definitionId: source.catalogCardId,
          title: source.title,
          englishRulesText: source.text,
        },
        card.localizedRulesText,
      ),
      [],
    );
    const first = expected.get(card.cardId);
    if (first)
      assert.deepEqual(
        [card.localizedTitle, card.rezCost, card.strength, card.frameSubtype],
        first.slice(0, 4),
      );
    const otherTitles = Object.values(catalog)
      .filter((other) => other.catalogCardId !== card.cardId)
      .flatMap((other) => [other.title, other.localizations?.de?.title]);
    assert(
      !otherTitles.includes(card.localizedTitle),
      `German title collision: ${card.localizedTitle}`,
    );
    const art = await readFile(new URL(card.art, root));
    assert.equal(
      createHash("sha256").update(art).digest("hex"),
      card.artGeneration.sha256,
    );
    const groups = ruleTextGroups(card.localizedRulesText);
    assert.equal(ruleTextFromGroups(groups), card.localizedRulesText);
    if (first)
      assert.equal(
        groups
          .flatMap((group) => group.items)
          .filter((item) => item.symbol === "subroutine").length,
        first[4],
      );
  }
});

test("complete German ICE faces keep all subroutines, readable type labels, costs and strength", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const card of cards) {
      const art = await readFile(new URL(card.art, root));
      const face = await renderIceCardSvg(page, presentation(card), art);
      assert(
        face.layout.ruleFont >= 28,
        `${card.printingId}: ${face.layout.ruleFont}px`,
      );
      assert(face.layout.titleFont >= 38);
      assert(face.layout.bottom <= face.layout.limit);
      assert(
        face.layout.lines.every(
          (line) => line.width <= line.availableWidth + 0.01,
        ),
      );
      const first = expected.get(card.cardId);
      if (first)
        assert.equal(
          (face.svg.match(/data-rule-symbol="subroutine"/g) ?? []).length,
          first[4],
        );
      if (card.frameSubtype === "code_gate")
        assert(face.svg.includes('data-ice-lower-panel="code_gate"'));
      await page.setContent(face.svg);
      assert.equal(
        await page.locator("image").getAttribute("preserveAspectRatio"),
        "xMidYMid slice",
      );
      for (const [field, value] of [
        ["cost", card.rezCost],
        ["strength", card.strength],
      ]) {
        const content = await page
          .locator(`[id$="-field-${field}"]`)
          .textContent();
        assert(
          content.includes(String(value)),
          `${card.printingId}: printed ${field} ${value}`,
        );
      }
      const type = await page
        .locator('[id$="-field-type"] text')
        .evaluate((node) => ({
          width: node.getBBox().width,
          text: node.textContent,
        }));
      assert.equal(type.text, card.localizedTypeLabel);
      assert(type.width <= (card.frameSubtype === "sentry" ? 598 : 280) + 1);
      const png = await readFile(new URL(card.rendered.full, root));
      assert.equal(png.readUInt32BE(16), 756);
      assert.equal(png.readUInt32BE(20), 1056);
    }
    const first = cards[0];
    const art = await readFile(new URL(first.art, root));
    assert.throws(
      () =>
        renderIceCardSvg(
          page,
          { ...presentation(first), iceKind: undefined },
          art,
        ),
      /Missing or ambiguous ICE frame subtype/,
    );
    await assert.rejects(
      renderIceCardSvg(page, { ...presentation(first), strength: null }, art),
      /Invalid printed ice value strength/,
    );
  } finally {
    await browser.close();
  }
});
