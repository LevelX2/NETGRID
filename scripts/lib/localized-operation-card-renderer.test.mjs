import {
  encodeFullCardImage,
  validateFullCardImage,
} from "../../packages/card-images/src/full-card-encoding.ts";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import {
  getPublicCardView,
  getPublicPrintingView,
} from "../../packages/cards/src/server/index.ts";
import { cardRuleTranslationIssues } from "../../apps/web/i18n/card-rule-translation-validation.ts";
import {
  OPERATION_FRAME_ID,
  renderOperationCardSvg,
  writeCardFace,
} from "./corp-card-renderer.mjs";

const root = new URL("../../data/card-assets/localized/de/", import.meta.url);
const skin = JSON.parse(await readFile(new URL("cards.de.json", root), "utf8"));
const cards = skin.cards.filter((card) => card.type === "operation"),
  catalog = createRuntimeCardsById();
const setLabels = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};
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
  [503, ["Transaktionsfälscher", 1]],
  [504, ["Führungswechsel", 10]],
  [505, ["Netwatch-Creditgutschein", 0]],
  [506, ["Frisches Blut", 0]],
  [507, ["Nachtschicht", 0]],
  [508, ["Externe Sicherungen", 0]],
  [509, ["Überstundenprämien", 4]],
  [510, ["Planungsberater", 0]],
  [511, ["Stromnetzüberlastung", "X"]],
  [512, ["Projektberater", 12]],
  [513, ["Vergeltungsschlag", 0]],
  [514, ["Verbrannte Erde", 3]],
  [515, ["Silberstreif-Protokoll", 0]],
  [516, ["Systematischer Stellenabbau", 5]],
  [517, ["Teamumstrukturierung", 1]],
  [518, ["Trojanisches Pferd", 2]],
  [519, ["Stadterneuerung", 6]],
  [104, ["Corporate Guard®-Zeitarbeiter", 0]],
  [105, ["Kreditkonsolidierung", 10]],
  [106, ["Datensieber", 4]],
  [107, ["Notverschaltung", "X"]],
  [108, ["Menschenjagd", 4]],
  [109, ["Mietkaufvertrag", 0]],
  [110, ["Schlaghund-Peiler", 6]],
  [111, ["Unterweltspitzel", 6]],
  [20, ["Schlechte Zeiten", 4]],
  [21, ["Konzernrochade", 0]],
  [22, ["Rückgewinnungsprojekt", 0]],
]);

test("all 38 Operations bind canonical German rules, printed play costs and illustration bytes", async () => {
  assert.equal(
    cards.find((card) => card.cardId === 493).localizedFlavorText,
    "„Den Kaffee dürfen Sie behalten. Vorerst.“",
  );
  assert.deepEqual(
    cards.map((card) => card.cardId),
    [...expected.keys()],
  );
  assert.deepEqual(skin.scope.counts.operation, { expected: 38, actual: 38 });
  assert.equal(skin.scope.actualCount, 291);
  assert.equal(skin.scope.expectedCount, 291);
  assert.equal(skin.status, "complete_localized_cards_display_only");
  assert.deepEqual(
    ["originalset-v1", "proteus", "classic"].map(
      (set) => cards.filter((card) => card.sourceSetId === set).length,
    ),
    [27, 8, 3],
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
  for (const card of cards) {
    const source = catalog[card.cardId];
    assert.equal(card.frameId, OPERATION_FRAME_ID);
    assert.equal(source.type, "operation");
    assert.equal(card.sourceSetId, source.setId);
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.collectorNumber, source.collectorNumber);
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(
      card.localizedFlavorText,
      getPublicCardView(card.cardId).localizations.de.flavorText,
    );
    assert.equal(
      card.localizedRulesText,
      tooltips[card.sourceSetId][card.cardId],
    );
    assert.equal(card.sourceText, source.text);
    assert.deepEqual(
      [card.localizedTitle, card.playCost],
      expected.get(card.cardId),
    );
    if (source.playCost.kind === "variable_x") {
      assert.equal(card.playCost, "X");
      assert.equal(source.numeric.cost, null);
      assert.equal(source.playCost.creditsPerX, 1);
    } else {
      assert.equal(source.playCost.kind, "fixed");
      assert.equal(card.playCost, source.playCost.credits);
      assert.equal(card.playCost, source.numeric.cost);
    }
    assert.equal(card.rezCost, null);
    assert.equal(card.trashCost, null);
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
    const bytes = await readFile(new URL(card.art, root));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      card.artGeneration.sha256,
    );
  }
});

test("complete German Operations fit the approved asymmetric frame with visible zero and X costs", async () => {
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
          flavorText: card.localizedFlavorText,
          typeLabel: card.localizedTypeLabel,
          playCost: card.playCost,
          locale: "de",
          footer: `${setLabels[card.sourceSetId]} / ${card.collectorNumber}`,
        },
        await readFile(new URL(card.art, root)),
      );
      assert(face.svg.includes("operation-copper"));
      assert(face.svg.includes('preserveAspectRatio="xMidYMid slice"'));
      await page.setContent(face.svg);
      assert.equal(
        await page
          .locator('[id$="-frame-base"]')
          .getAttribute("data-frame-material"),
        "asymmetric-copper",
      );
      const identifiers = await page
        .locator("[id]")
        .evaluateAll((nodes) => nodes.map((node) => node.id));
      assert.equal(
        identifiers.length,
        new Set(identifiers).size,
        `Duplicate SVG identifiers: ${card.printingId}`,
      );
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
      assert(face.layout.ruleFont >= 30);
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
      await validateFullCardImage(png);
      if (card.localizedFlavorText !== undefined) {
        const flavor = page.locator('[data-field="flavor"]');
        assert.equal(
          (await flavor.locator("text").allTextContents()).join(" "),
          card.localizedFlavorText.replace(/\s+/gu, " "),
        );
        assert.equal(
          await flavor.evaluate((node) => getComputedStyle(node).fontStyle),
          "italic",
        );
        assert(face.layout.flavor.font < face.layout.ruleFont);
        await writeCardFace(page, face, undefined);
        assert.equal(
          createHash("sha256")
            .update(
              await encodeFullCardImage(
                await page.screenshot({ omitBackground: true }),
              ),
            )
            .digest("hex"),
          createHash("sha256").update(png).digest("hex"),
          `Published flavor differs: ${card.printingId}`,
        );
      }
    }
  } finally {
    await browser.close();
  }
});

test("complete Systempflege rules keep both modes inside the standard frame", async () => {
  const normal = JSON.parse(
    await readFile(
      new URL(
        "../../data/card-assets/maintenance-window/cards.images.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const artwork = JSON.parse(
    await readFile(
      new URL(
        "../../docs/ui-designsets/maintenance-window-studio/art/manifest.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const entry = normal.cards.find((card) => card.cardId === 684),
    source = catalog[684];
  const candidates = artwork.assets.filter(
    (art) => art.artifactHash === entry.artifactHash,
  );
  assert.equal(candidates.length, 1);
  const bytes = await readFile(
    new URL(
      `../../docs/ui-designsets/maintenance-window-studio/art/${candidates[0].file}`,
      import.meta.url,
    ),
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const locale of ["de", "en"]) {
      const text = source.localizations[locale];
      const face = await renderOperationCardSvg(
        page,
        {
          id: entry.printingId,
          title: text.title,
          rulesText: text.rulesText,
          typeLabel: "Operation",
          playCost: source.playCost.credits,
          locale,
          footer: "MAINTENANCE WINDOW / 684",
        },
        bytes,
      );
      assert.equal(face.geometry.art.h, 528);
      assert.equal(face.geometry.rules.y, 717);
      assert(face.layout.ruleFont >= 28);
      assert(face.layout.bottom <= face.layout.limit);
      assert.equal(
        face.layout.lines
          .map((line) => line.text)
          .join("")
          .replace(/\s/gu, ""),
        text.rulesText.replace(/\s/gu, ""),
      );
      await page.setContent(face.svg);
      assert.equal(
        Number(
          await page
            .locator('[id$="-frame-base"]')
            .getAttribute("data-rules-inset"),
        ),
        0,
      );
      assert.equal(
        await page.locator('[id$="-field-title"] text').textContent(),
        text.title,
      );
    }
  } finally {
    await browser.close();
  }
});

test("unknown Operation costs are rejected instead of receiving an invented number", async () => {
  const card = cards.find((card) => card.cardId === 511);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(),
      art = await readFile(new URL(card.art, root));
    for (const playCost of [null, "Y", -1])
      await assert.rejects(
        renderOperationCardSvg(
          page,
          {
            id: card.printingId,
            title: card.localizedTitle,
            rulesText: card.localizedRulesText,
            typeLabel: card.localizedTypeLabel,
            playCost,
            locale: "de",
            footer: "ORIGINALSET / 299",
          },
          art,
        ),
        /Invalid printed operation value cost/,
      );
  } finally {
    await browser.close();
  }
});

test("published Maintenance Window Operations exactly match canonical type, costs, text and illustration", async () => {
  const tracked = new Set(
    execFileSync(
      "git",
      [
        "ls-files",
        "data/local-assets/card-images/generated-maintenance-window",
      ],
      { cwd: new URL("../../", import.meta.url), encoding: "utf8" },
    )
      .split(/\r?\n/u)
      .filter(Boolean),
  );
  const normal = JSON.parse(
    await readFile(
      new URL(
        "../../data/card-assets/maintenance-window/cards.images.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const art = JSON.parse(
    await readFile(
      new URL(
        "../../docs/ui-designsets/maintenance-window-studio/art/manifest.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const entries = normal.cards.filter(
    (entry) => catalog[entry.cardId].type === "operation",
  );
  assert.deepEqual(
    entries.map((entry) => entry.cardId).sort((a, b) => a - b),
    Object.values(catalog)
      .filter(
        (card) => card.setId === normal.setId && card.type === "operation",
      )
      .map((card) => card.catalogCardId)
      .sort((a, b) => a - b),
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const entry of entries) {
      const source = catalog[entry.cardId],
        printing = getPublicPrintingView(entry.printingId),
        images = art.assets.filter(
          (image) => image.artifactHash === entry.artifactHash,
        );
      assert.equal(images.length, 1);
      assert.equal(printing.setId, normal.setId);
      assert.ok(printing.collectorNumber.trim());
      const image = images[0],
        bytes = await readFile(
          new URL(
            `../../docs/ui-designsets/maintenance-window-studio/art/${image.file}`,
            import.meta.url,
          ),
        );
      assert.equal(
        createHash("sha256").update(bytes).digest("hex"),
        image.sha256,
      );
      for (const locale of ["de", "en"]) {
        assert(
          tracked.has(`data/local-assets/card-images/${entry[locale].file}`),
          `Published image must be versioned: ${entry.cardId} ${locale}`,
        );
        const text = getPublicCardView(entry.cardId).localizations[locale];
        const face = await renderOperationCardSvg(
          page,
          {
            id: `${entry.printingId}-${locale}`,
            title: text.title,
            rulesText: text.rulesText,
            flavorText: text.flavorText,
            typeLabel: "Operation",
            playCost: source.playCost.credits,
            locale,
            footer: `${locale === "de" ? "WARTUNGSFENSTER" : "MAINTENANCE WINDOW"} / ${printing.collectorNumber}`,
          },
          bytes,
        );
        await writeCardFace(page, face, undefined);
        const actual = await encodeFullCardImage(
          await page.screenshot({ omitBackground: true }),
        );
        assert.equal(
          createHash("sha256").update(actual).digest("hex"),
          entry[locale].sha256,
          `Published Operation differs: ${entry.cardId} ${locale}`,
        );
      }
    }
  } finally {
    await browser.close();
  }
});
