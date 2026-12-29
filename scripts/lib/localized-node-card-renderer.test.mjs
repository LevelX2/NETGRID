import { validateFullCardImage } from "../../packages/card-images/src/full-card-encoding.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { cardRuleTranslationIssues } from "../../apps/web/i18n/card-rule-translation-validation.ts";
import { NODE_FRAME_ID, renderNodeCardSvg } from "./corp-card-renderer.mjs";
import { ruleTextGroups, ruleTextFromGroups } from "./card-rule-symbols.mjs";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const cards = skin.cards.filter((card) => card.type === "asset");
const catalog = createRuntimeCardsById();
const setLabels = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};
const expected = new Map([
  [520, ["ACME Spar- und Kreditbank", 0, 0]],
  [521, ["BBS-Flüsterkampagne", 0, 4]],
  [522, ["Blutkatze", 6, 0]],
  [523, ["Braindance-Kampagne", 6, 7]],
  [524, ["Niederlassung Chicago", 2, 1]],
  [525, ["Stadtüberwachung", 1, 2]],
  [526, ["Konzernverhandlungszentrum", 0, 3]],
  [527, ["Corprunner-Überreste", 2, 0]],
  [528, ["Cowboy-Sysop", 0, 3]],
  [529, ["Datenmaurer", 1, 1]],
]);

test("all 56 Nodes bind German rules, original values and actual illustration bytes across three sets", async () => {
  assert.deepEqual(
    cards.slice(0, 10).map((card) => card.cardId),
    [...expected.keys()],
  );
  assert.equal(cards.length, 56);
  assert.deepEqual(skin.scope.counts.asset, { expected: 56, actual: 56 });
  assert.equal(skin.scope.actualCount, skin.cards.length);
  assert.equal(skin.scope.expectedCount, 291);
  assert.equal(
    skin.status,
    skin.scope.actualCount === skin.scope.expectedCount
      ? "complete_localized_cards_display_only"
      : "partial_localized_cards_display_only",
  );
  const tooltips = Object.fromEntries(
    await Promise.all(
      ["originalset-v1", "proteus", "classic"].map(async (set) => [
        set,
        JSON.parse(
          await readFile(
            new URL(
              `../../apps/web/i18n/card-rule-translations/${set}.de.json`,
              import.meta.url,
            ),
            "utf8",
          ),
        ),
      ]),
    ),
  );
  const sources = Object.values(catalog).filter(
    (card) => card.type === "asset" && Object.hasOwn(tooltips, card.setId),
  );
  assert.deepEqual(
    new Set(cards.map((card) => card.cardId)),
    new Set(sources.map((card) => card.catalogCardId)),
  );
  assert.deepEqual(
    ["originalset-v1", "proteus", "classic"].map(
      (set) => cards.filter((card) => card.sourceSetId === set).length,
    ),
    [41, 11, 4],
  );
  for (const card of cards) {
    const source = catalog[card.cardId];
    assert.equal(card.frameId, NODE_FRAME_ID);
    assert.equal(source.type, "asset");
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.collectorNumber, source.collectorNumber);
    assert.equal(card.sourceSetId, source.setId);
    assert.equal(card.sourceText, source.text);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(
      card.localizedRulesText,
      tooltips[card.sourceSetId][card.cardId],
    );
    if (expected.has(card.cardId))
      assert.deepEqual(
        [card.localizedTitle, card.rezCost, card.trashCost],
        expected.get(card.cardId),
      );
    assert.equal(card.rezCost, source.numeric.rezCost);
    assert.equal(card.trashCost, source.numeric.trashCost);
    assert.deepEqual(card.sourceSubtypes, source.subtypes);
    assert.deepEqual(
      cardRuleTranslationIssues(
        {
          definitionId: card.cardId,
          title: source.title,
          localizedTitle: card.localizedTitle,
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
    const art = await readFile(new URL(card.art, root));
    assert.equal(
      createHash("sha256").update(art).digest("hex"),
      card.artGeneration.sha256,
    );
  }
});

test("canonical A headings print action costs without treating prose or names as costs", () => {
  for (const text of [
    "A: Nimm [2] von BBS Whispering Campaign.",
    "A, [3]: Lege zwei Entwicklungsmarker.",
    "A:Trace 5 – Bei Erfolg ein Tag.",
  ]) {
    const groups = ruleTextGroups(text);
    assert.equal(ruleTextFromGroups(groups), text);
    const symbols = groups
      .flatMap((group) => group.items)
      .filter((item) => item.symbol === "action");
    assert.equal(symbols.length, 1);
    assert.equal(symbols[0].amount, 1);
  }
  const triple = ruleTextGroups("A, A, A: Erhalte [6].");
  assert.deepEqual(
    triple
      .flatMap((group) => group.items)
      .filter((item) => item.symbol === "action")
      .map((item) => item.amount),
    [1, 1, 1],
  );
  const selfTrash = ruleTextGroups("A, T: Erhalte [4].");
  assert.equal(ruleTextFromGroups(selfTrash), "A, T: Erhalte [4].");
  assert.equal(
    selfTrash
      .flatMap((group) => group.items)
      .filter((item) => item.symbol === "trash").length,
    1,
  );
  for (const text of ["Wähle A: die erste Option.", "a, b und c", "A-Team"]) {
    assert.equal(
      ruleTextGroups(text)
        .flatMap((group) => group.items)
        .filter((item) => item.kind === "symbol").length,
      0,
    );
  }
});

test("complete German Nodes fit the existing PCB frame with visible rez and trash costs", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const card of cards) {
      const face = await renderNodeCardSvg(
        page,
        {
          id: card.printingId,
          title: card.localizedTitle,
          rulesText: card.localizedRulesText,
          typeLabel: card.localizedTypeLabel,
          sourceSubtypes: card.sourceSubtypes,
          rezCost: card.rezCost,
          trashCost: card.trashCost,
          locale: "de",
          footer: `${setLabels[card.sourceSetId]} / ${card.collectorNumber}`,
        },
        await readFile(new URL(card.art, root)),
      );
      assert(face.svg.includes('data-frame-material="node-pcb"'));
      assert(face.svg.includes('preserveAspectRatio="xMidYMid slice"'));
      await page.setContent(face.svg);
      for (const [field, value] of [
        ["cost", card.rezCost],
        ["trash", card.trashCost],
      ]) {
        const content = await page
          .locator(`[id$="-field-${field}"]`)
          .textContent();
        assert(
          content.includes(String(value)),
          `${card.printingId}: printed ${field} ${value}`,
        );
      }
      assert(face.layout.ruleFont >= 28);
      assert(face.layout.titleFont >= 38);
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
        card.localizedRulesText.replace(/\s/gu, ""),
      );
      assert.equal(
        (face.svg.match(/data-rule-symbol="action"/gu) ?? []).length,
        ruleTextGroups(card.localizedRulesText)
          .flatMap((group) => group.items)
          .filter((item) => item.symbol === "action").length,
      );
      if (card.cardId === 555)
        assert.equal(
          (face.svg.match(/data-rule-symbol="action"/gu) ?? []).length,
          3,
        );
      if (card.cardId === 540)
        assert.equal(
          (face.svg.match(/data-rule-symbol="trash"/gu) ?? []).length,
          1,
        );
      if ([543, 29].includes(card.cardId))
        assert(
          face.layout.reminder,
          `${card.printingId}: complete uniqueness reminder`,
        );
      const png = await readFile(new URL(card.rendered.full, root));
      await validateFullCardImage(png);
    }
  } finally {
    await browser.close();
  }
});
