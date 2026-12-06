import { validateFullCardImage } from "../../packages/card-images/src/full-card-encoding.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { cardRuleTranslationIssues } from "../../apps/web/i18n/card-rule-translation-validation.ts";
import {
  AGENDA_FRAME_ID,
  UPGRADE_FRAME_ID,
  renderAgendaCardSvg,
  renderUpgradeCardSvg,
} from "./corp-card-renderer.mjs";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const catalog = createRuntimeCardsById();
const ids = [
  59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 118, 120, 121, 122, 123, 124, 125,
  127, 128, 129, 130, 131, 135, 5, 6, 7, 8, 24, 26, 27, 28, 30,
];
const cards = skin.cards.filter((card) => ids.includes(card.cardId));

test("the final 32 German corporation faces complete all three sets and retain canonical values", async () => {
  assert.deepEqual(
    cards.map((card) => card.cardId),
    ids,
  );
  assert.equal(skin.status, "complete_localized_cards_display_only");
  assert.deepEqual(skin.scope.counts, {
    agenda: { expected: 47, actual: 47 },
    upgrade: { expected: 44, actual: 44 },
    ice: { expected: 106, actual: 106 },
    asset: { expected: 56, actual: 56 },
    operation: { expected: 38, actual: 38 },
  });
  assert.equal(skin.cards.length, 291);
  assert.equal(skin.scope.actualCount, 291);
  assert.equal(skin.scope.expectedCount, 291);
  assert.deepEqual(
    ["proteus", "classic"].flatMap((set) =>
      ["agenda", "upgrade"].map(
        (type) =>
          cards.filter((card) => card.sourceSetId === set && card.type === type)
            .length,
      ),
    ),
    [10, 13, 4, 5],
  );
  const hashes = new Set(
    skin.cards
      .filter((card) => !ids.includes(card.cardId))
      .map((card) => card.artGeneration.sha256),
  );
  const tooltips = Object.fromEntries(
    await Promise.all(
      ["proteus", "classic"].map(async (set) => [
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
  for (const card of cards) {
    const source = catalog[card.cardId];
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.sourceSetId, source.setId);
    assert.equal(card.collectorNumber, source.collectorNumber);
    assert.equal(card.sourceText, source.text);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(
      card.localizedRulesText,
      tooltips[card.sourceSetId][card.cardId],
    );
    assert.deepEqual(card.sourceSubtypes, source.subtypes);
    if (card.type === "agenda") {
      assert.equal(card.frameId, AGENDA_FRAME_ID);
      assert.equal(
        card.advancementRequirement,
        source.numeric.advancementRequirement,
      );
      assert.equal(card.agendaPoints, source.numeric.agendaPoints);
    } else {
      assert.equal(card.frameId, UPGRADE_FRAME_ID);
      assert.equal(card.rezCost, source.numeric.rezCost);
      assert.equal(card.trashCost, source.numeric.trashCost);
    }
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
    assert(
      !Object.values(catalog)
        .filter((other) => other.catalogCardId !== card.cardId)
        .flatMap((other) => [other.title, other.localizations?.de?.title])
        .includes(card.localizedTitle),
      `Title collision: ${card.localizedTitle}`,
    );
    const bytes = await readFile(new URL(card.art, root));
    const hash = createHash("sha256").update(bytes).digest("hex");
    assert.equal(hash, card.artGeneration.sha256);
    assert(!hashes.has(hash), `Duplicate illustration: ${card.cardId}`);
    hashes.add(hash);
    assert.equal(card.artGeneration.method, "imagegen built-in");
    assert(card.artPrompt.includes("full-bleed"));
    assert(card.artPrompt.includes("no recurring protagonist"));
  }
  assert.equal(catalog[68].numeric.agendaPoints, 3);
  assert.match(catalog[68].localizations.de.rulesText, /4/);
});

test("all 32 full texts fit shared frames, including separate region notes and visible zero costs", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const card of cards) {
      const render =
        card.type === "agenda" ? renderAgendaCardSvg : renderUpgradeCardSvg;
      const face = await render(
        page,
        {
          id: card.printingId,
          title: card.localizedTitle,
          rulesText: card.localizedRulesText,
          typeLabel: card.localizedTypeLabel,
          sourceSubtypes: card.sourceSubtypes,
          advancementRequirement: card.advancementRequirement,
          points: card.agendaPoints,
          rezCost: card.rezCost,
          trashCost: card.trashCost,
          locale: "de",
          footer: `${card.sourceSetId.toUpperCase()} / ${card.collectorNumber}`,
        },
        await readFile(new URL(card.art, root)),
      );
      assert(face.layout.ruleFont >= 28, card.printingId);
      assert(face.layout.titleFont >= 38, card.printingId);
      assert(face.layout.bottom <= face.layout.limit, card.printingId);
      const lines = [
        ...face.layout.lines,
        ...(face.layout.reminder?.lines ?? []),
      ];
      assert.equal(
        lines
          .map((line) => line.text)
          .join("")
          .replace(/\s/g, ""),
        card.localizedRulesText.replace(/\s/g, ""),
        card.printingId,
      );
      assert(lines.every((line) => line.width <= line.availableWidth));
      const region =
        card.type === "upgrade" && card.sourceSubtypes.includes("region");
      assert.equal(face.layout.reminder?.kind === "region", region);
      if (region) {
        const note = face.layout.reminder;
        assert(note.font <= 26 && note.font < face.layout.ruleFont);
        assert(note.bottom <= face.layout.limit);
        assert(
          note.lines[0].y - note.font * 0.84 >= face.layout.bottom + 17.99,
        );
      }
      assert.match(face.svg, /<image x="40" y="42" width="676" height="528"/);
      assert.match(face.svg, /preserveAspectRatio="xMidYMid slice"/);
      await page.setContent(face.svg);
      if (card.type === "upgrade") {
        assert.match(face.svg, /id="[^"]+-field-trash"/);
        assert(
          (await page.locator("text").allTextContents()).includes(
            String(card.rezCost),
          ),
        );
        assert(
          (await page.locator("text").allTextContents()).includes(
            String(card.trashCost),
          ),
        );
      } else {
        const text = await page.locator("text").allTextContents();
        assert(text.includes(String(card.advancementRequirement)));
        assert(text.includes(String(card.agendaPoints)));
      }
      const png = await readFile(new URL(card.rendered.full, root));
      await validateFullCardImage(png);
    }
  } finally {
    await browser.close();
  }
});
