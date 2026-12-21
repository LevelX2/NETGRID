import { validateFullCardImage } from "../../packages/card-images/src/full-card-encoding.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { ruleTextGroups, ruleTextFromGroups } from "./card-rule-symbols.mjs";
import {
  UPGRADE_FRAME_ID,
  renderUpgradeCardSvg,
} from "./corp-card-renderer.mjs";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const catalog = createRuntimeCardsById();
const expected = new Map([
  [561, ["Erdferkel", 0, 4]],
  [562, ["Veraltete Schnittstellenroutinen", 2, 1]],
  [563, ["Bizarre Verschlüsselung", 0, 1]],
  [564, ["Chester Mix", 0, 3]],
  [565, ["Chimäre", 2, 3]],
  [566, ["Heulsuse", 1, 2]],
  [567, ["Stationsnetz Crystal Palace", 5, 5]],
  [568, ["Eingreifteam", 1, 2]],
  [569, ["Dieter Esslin", 0, 3]],
  [570, ["Dr. Dreff", 0, 3]],
  [571, ["Jenny Jett", 1, 1]],
  [572, ["Stadtnetz Jerusalem", 2, 5]],
  [573, ["Namatoki Plaza", 3, 1]],
  [574, ["Stadtnetz New Galveston", 1, 4]],
  [575, ["Olivia Salazar", 0, 1]],
  [576, ["Omni Kismet, Ph.D.", 0, 3]],
  [577, ["Stadtnetz Paris", 2, 6]],
  [578, ["Falsche Fährten", 1, 1]],
  [579, ["Stadtnetz Rio de Janeiro", 1, 6]],
  [580, ["Mobiles U-Boot", 3, 0]],
  [581, ["Stadtnetz Singapur", 0, 5]],
  [582, ["Tesserakt-Fortbau", 2, 3]],
  [583, ["Machtkampf Tokio–Chiba", 0, 6]],
  [584, ["Turbeau Delacroix", 1, 2]],
  [585, ["24-Stunden-Überwachung", 1, 2]],
  [586, ["Stadtnetz Washington, D.C.", 7, 6]],
]);
const cards = skin.cards.filter(
  (card) => card.type === "upgrade" && card.sourceSetId === "originalset-v1",
);
const presentation = (card) => ({
  id: card.printingId,
  title: card.localizedTitle,
  rulesText: card.localizedRulesText,
  typeLabel: card.localizedTypeLabel,
  sourceSubtypes: card.sourceSubtypes,
  rezCost: card.rezCost,
  trashCost: card.trashCost,
  locale: "de",
  footer: `ORIGINALSET / ${card.printingId.split("_")[2]}`,
});

test("German upgrade faces bind canonical text, original costs and actual illustration bytes", async () => {
  assert.deepEqual(
    cards.map((card) => card.cardId),
    [...expected.keys()],
  );
  assert.deepEqual(skin.scope.counts.upgrade, {
    expected: 44,
    actual: 44,
  });
  assert.equal(skin.scope.actualCount, skin.cards.length);
  assert.equal(
    skin.status,
    skin.scope.actualCount === skin.scope.expectedCount
      ? "complete_localized_cards_display_only"
      : "partial_localized_cards_display_only",
  );
  const otherTitles = Object.values(catalog)
    .filter((card) => !expected.has(card.catalogCardId))
    .flatMap((card) => [card.title, card.localizations?.de?.title]);
  for (const card of cards) {
    const source = catalog[card.cardId];
    assert.equal(card.frameId, UPGRADE_FRAME_ID);
    assert.deepEqual(
      [card.localizedTitle, card.rezCost, card.trashCost],
      expected.get(card.cardId),
    );
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.sourceText, source.text);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(card.rezCost, source.numeric.rezCost);
    assert.equal(card.trashCost, source.numeric.trashCost);
    assert(!otherTitles.includes(card.localizedTitle));
    const art = await readFile(new URL(card.art, root));
    assert.equal(
      createHash("sha256").update(art).digest("hex"),
      card.artGeneration.sha256,
    );
  }
});

test("complete German upgrade rules fit the silver frame without covering trash costs", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const card of cards) {
      const face = await renderUpgradeCardSvg(
        page,
        presentation(card),
        await readFile(new URL(card.art, root)),
      );
      assert(face.svg.includes('data-frame-material="brushed-silver"'));
      assert(face.svg.includes('data-frame-detail="upgrade-device-housings"'));
      assert.match(face.svg, /<image x="40" y="42" width="676" height="528"/);
      assert.match(face.svg, /id="[^"]+-field-trash"/);
      if (card.cardId === 582) {
        assert.match(card.localizedRulesText, /\n\n→ /u);
        assert.equal(
          (face.svg.match(/data-rule-symbol="subroutine"/g) ?? []).length,
          1,
        );
      }
      assert(face.layout.ruleFont >= 28);
      assert(face.layout.titleFont >= 38);
      assert(face.layout.bottom <= face.layout.limit);
      const region = card.sourceSubtypes.includes("region");
      assert.equal(face.layout.reminder?.kind === "region", region);
      if (region) {
        const note = face.layout.reminder;
        assert(note.font < face.layout.ruleFont && note.font <= 26);
        assert.match(note.fontFamily, /serif/);
        assert.equal(note.italic, false);
        assert(
          note.lines[0].y - note.font * 0.84 >= face.layout.bottom + 17.99,
        );
        assert(note.bottom <= face.layout.limit);
        assert(note.lines.every((line) => line.width <= line.availableWidth));
        assert(
          note.lines
            .flatMap((line) => line.items)
            .some((item) => /^Region(?:en)?$/.test(item.text) && item.bold),
        );
        await page.setContent(face.svg);
        const printed = await page
          .locator('[data-card-reminder="region"] text')
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const box = node.getBBox();
              const style = getComputedStyle(node);
              return {
                left: box.x,
                right: box.x + box.width,
                top: box.y,
                bottom: box.y + box.height,
                font: style.fontFamily,
                italic: style.fontStyle,
              };
            }),
          );
        // Georgia's serif can overhang the 116px advance origin by one pixel.
        assert(
          printed.every(
            (item) =>
              item.left >= 115 &&
              item.right <= 640.1 &&
              item.bottom <= 977.1 &&
              item.italic === "normal" &&
              /Georgia/.test(item.font),
          ),
        );
        assert(
          printed.every((item) => item.bottom < 916 || item.right <= 607.1),
        );
      }
      const bold = new Set(
        [...face.layout.lines, ...(face.layout.reminder?.lines ?? [])]
          .flatMap((line) => line.items)
          .filter((item) => item.bold)
          .map((item) => item.text),
      );
      for (const word of [
        "Runner",
        "Run",
        "HQ",
        "Tag",
        "Crying-Counter",
        card.localizedTitle,
      ])
        assert(
          !bold.has(word),
          `${card.cardId}: ordinary prose/name became bold: ${word}`,
        );
      assert.equal(
        [...face.layout.lines, ...(face.layout.reminder?.lines ?? [])]
          .map((line) => line.text)
          .join(" ")
          .replace(/\s/g, ""),
        card.localizedRulesText.replace(/\s/g, ""),
      );
      assert(
        face.layout.lines.every((line) => line.width <= line.availableWidth),
      );
      const png = await readFile(new URL(card.rendered.full, root));
      await validateFullCardImage(png);
      const pixels = await page.evaluate(async (data) => {
        const img = new Image();
        img.src = `data:image/webp;base64,${data}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return [
          [20, 400],
          [740, 400],
          [400, 850],
        ].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
      }, png.toString("base64"));
      for (const [r, g, b, a] of pixels) {
        assert.equal(a, 255);
        assert(
          Math.max(r, g, b) - Math.min(r, g, b) < 45,
          `Silver/pale window missing: ${card.cardId}`,
        );
      }
    }
    const sample = cards[0];
    const art = await readFile(new URL(sample.art, root));
    const typeWords = [
      "Worms",
      "Worm",
      "ICE",
      "Icebreakern",
      "Agenden",
      "Daemon",
      "Walls",
      "Agenda",
      "Node",
      "Nodes",
      "Upgrades",
      "Stealth",
    ];
    const example = await renderUpgradeCardSvg(
      page,
      { ...presentation(sample), rulesText: `${typeWords.join(" ")} Trace 4` },
      art,
    );
    const emphasized = example.layout.lines
      .flatMap((line) => line.items)
      .filter((item) => item.bold)
      .map((item) => item.text);
    assert.deepEqual(emphasized, [...typeWords, "Trace"]);
    await assert.rejects(
      renderUpgradeCardSvg(
        page,
        { ...presentation(sample), rezCost: undefined },
        art,
      ),
      /Invalid printed upgrade value/,
    );
    await assert.rejects(
      renderUpgradeCardSvg(
        page,
        { ...presentation(sample), sourceSubtypes: undefined },
        art,
      ),
      /Missing upgrade source subtypes/,
    );
    await assert.rejects(
      renderUpgradeCardSvg(
        page,
        { ...presentation(sample), sourceSubtypes: ["region"] },
        art,
      ),
      /Missing separate standard Region rules/,
    );
    await assert.rejects(
      renderUpgradeCardSvg(
        page,
        {
          ...presentation(sample),
          rulesText: sample.localizedRulesText.repeat(4),
        },
        art,
      ),
      /below the frame minimum/,
    );
  } finally {
    await browser.close();
  }
});

test("Original upgrade type emphasis preserves wording and keeps names and ordinary prose plain", () => {
  for (const [text, words] of [
    [
      "ICE, Agenden, Agenda, Nodes, Node, Upgrades, Upgrade, Daemon, Regionen und Region; mit Icebreakern. Runner, Run, HQ und Crying-Counter.",
      [
        "ICE",
        "Agenden,",
        "Agenda,",
        "Nodes,",
        "Node,",
        "Upgrades,",
        "Upgrade,",
        "Daemon,",
        "Regionen",
        "Region;",
        "Icebreakern.",
      ],
    ],
    [
      "ice agendas agenda nodes node upgrades upgrade daemons daemon regions region",
      [
        "ice",
        "agendas",
        "agenda",
        "nodes",
        "node",
        "upgrades",
        "upgrade",
        "daemons",
        "daemon",
        "regions",
        "region",
      ],
    ],
  ]) {
    const groups = ruleTextGroups(text, { cardTypeReferences: true });
    assert.equal(ruleTextFromGroups(groups), text);
    const bold = groups
      .flatMap((group) => group.items)
      .filter((item) => item.bold)
      .map((item) => item.text);
    assert.deepEqual(
      bold,
      words.map((word) => word.replace(/[.,;]/g, "")),
    );
    assert.equal(
      ruleTextGroups("ICE Agenda Node Upgrade Daemon Region")
        .flatMap((g) => g.items)
        .some((i) => i.bold),
      false,
    );
  }
  const ownName = "Region";
  assert.equal(
    ruleTextGroups("Region", { cardTitle: ownName, cardTypeReferences: true })
      .flatMap((g) => g.items)
      .some((i) => i.bold),
    false,
  );
});
