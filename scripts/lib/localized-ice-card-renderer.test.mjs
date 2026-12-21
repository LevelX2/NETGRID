import { validateFullCardImage } from "../../packages/card-images/src/full-card-encoding.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { cardRuleTranslationIssues } from "../../apps/web/i18n/card-rule-translation-validation.ts";
import { ICE_FRAME_ID, renderIceCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextFromGroups, ruleTextGroups } from "./card-rule-symbols.mjs";
import { cardSpec as icebergSpec } from "../../packages/cards/src/specs/proteus/onr_proteus_027_iceberg.card-spec.ts";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const catalog = createRuntimeCardsById();
const cards = skin.cards.filter((card) => card.type === "ice");
const setLabels = {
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
  footer: `${setLabels[card.sourceSetId]} / ${card.collectorNumber}`,
});

test("all 106 ICE bind canonical German rules, original values and generated artwork across three sets", async () => {
  assert.deepEqual(
    cards.slice(0, 10).map((card) => card.cardId),
    [...expected.keys()],
  );
  assert.deepEqual(skin.scope.counts.ice, {
    expected: 106,
    actual: cards.length,
  });
  assert.equal(cards.length, 106);
  assert.deepEqual(skin.scope.sets, {
    "originalset-v1": {
      expected: 187,
      actual: skin.cards.filter((card) => card.sourceSetId === "originalset-v1")
        .length,
    },
    proteus: { expected: 77, actual: 77 },
    classic: { expected: 27, actual: 27 },
  });
  const tooltips = Object.fromEntries(
    await Promise.all(
      Object.keys(setLabels).map(async (setId) => [
        setId,
        JSON.parse(
          await readFile(
            new URL(
              `../../apps/web/i18n/card-rule-translations/${setId}.de.json`,
              import.meta.url,
            ),
            "utf8",
          ),
        ),
      ]),
    ),
  );
  for (const card of cards) {
    const source = catalog[card.cardId];
    assert.equal(card.frameId, ICE_FRAME_ID);
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(card.sourceSetId, source.setId);
    assert.equal(card.collectorNumber, source.collectorNumber);
    assert.equal(
      card.localizedRulesText,
      tooltips[card.sourceSetId][card.cardId],
    );
    assert.equal(card.sourceText, source.text);
    assert.deepEqual(card.sourceSubtypes, source.subtypes);
    assert.equal(card.rezCost, source.numeric.rezCost);
    assert.equal(
      card.strength,
      source.strengthModel.kind === "paid_x" ? "X" : source.numeric.strength,
    );
    assert.deepEqual(card.strengthModel, source.strengthModel);
    const kinds = source.subtypes.filter((type) =>
      ["wall", "code gate", "code_gate", "sentry"].includes(type),
    );
    assert.equal(kinds.length, 1);
    assert.equal(card.frameSubtype, kinds[0].replace(" ", "_"));
    assert.deepEqual(
      cardRuleTranslationIssues(
        {
          definitionId: source.catalogCardId,
          title: source.title,
          localizedTitle: card.localizedTitle,
          englishRulesText: source.text,
        },
        card.localizedRulesText,
      ).map((issue) => issue.code),
      [],
      card.printingId,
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
      if (quotedSubroutines.has(card.cardId)) {
        const references = (face.svg.match(/data-rule-reference="true"/g) ?? [])
          .length;
        assert.equal(references, 1, `${card.printingId}: cited subroutine`);
        assert.equal(
          (face.svg.match(/data-rule-symbol="subroutine"/g) ?? []).length -
            references,
          quotedSubroutines.get(card.cardId),
          `${card.printingId}: actual printed subroutines`,
        );
      }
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
      await validateFullCardImage(png);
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
    assert.deepEqual(
      cards.filter((card) => card.strength === "X").map((card) => card.cardId),
      [78, 83],
    );
    assert.equal(icebergSpec.engine.printedSubroutines.length, 1);
    assert.equal(icebergSpec.engine.abilities[0].costs[0].amount, 2);
    assert.match(icebergSpec.text.localizations.de.rulesText, /\n\n\[2\]:/u);
  } finally {
    await browser.close();
  }
});
