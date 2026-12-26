import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
// English Operation faces reuse the exact existing German artwork and common frames.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { format } from "prettier";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { getPublicCardView } from "../packages/cards/src/server/index.ts";
import {
  OPERATION_FRAME_ID,
  renderOperationCardSvg,
  writeCardFace,
  WIDTH,
  HEIGHT,
} from "./lib/corp-card-renderer.mjs";
import {
  readAuthoringCatalog,
  renderingSourcePaths,
} from "../studio/app/src/authoring-sources.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const access = cardAssetRenderAccess(root, {
  write:
    !process.argv.includes("--check") &&
    !process.argv.includes("--measure-only"),
});
const sourceSets = ["originalset-v1", "proteus", "classic"];
const setLabels = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};
const assetDirectory = "generated-corporation-operations";

const manifestFile = access.textOutput(
  "data/card-assets/corporation-operations/cards.images.json",
);
const legacyRoot = "data/card-assets/localized/de";
const legacy = JSON.parse(
  await readFile(path.join(root, legacyRoot, "cards.de.json"), "utf8"),
).cards.filter((card) => card.type === "operation");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const frameSources = [
  ...renderingSourcePaths(readAuthoringCatalog(root)),
  "scripts/lib/corp-card-renderer.mjs",
];
const frameSHA256 = hash(
  Buffer.concat(
    await Promise.all(
      frameSources.map((file) => readFile(path.join(root, file))),
    ),
  ),
);
const rendererSHA256 = hash(await readFile(fileURLToPath(import.meta.url)));
const catalog = Object.values(createRuntimeCardsById())
  .filter(
    (card) => sourceSets.includes(card.setId) && card.type === "operation",
  )
  .sort(
    (a, b) =>
      sourceSets.indexOf(a.setId) - sourceSets.indexOf(b.setId) ||
      a.collectorNumber.localeCompare(b.collectorNumber, "en", {
        numeric: true,
      }),
  );
assert.equal(catalog.length, 38);
assert.equal(legacy.length, 38);
assert.equal(new Set(legacy.map((card) => card.cardId)).size, 38);
const subtypeLabels = {
  virus: "Virus",
  double: "Double",
  transactions: "Transactions",
  gray_ops: "Gray Ops",
  "gray ops": "Gray Ops",
  "black ops": "Black Ops",
};
function printedOperationCost(card) {
  const model = card.playCost;
  if (
    model?.kind === "fixed" &&
    Number.isSafeInteger(model.credits) &&
    model.credits >= 0 &&
    card.numeric.cost === model.credits
  )
    return model.credits;
  if (
    model?.kind === "variable_x" &&
    [0, 1].includes(model.minimumX) &&
    model.creditsPerX === 1 &&
    model.maximumX?.kind === "context" &&
    card.numeric.cost === null
  )
    return "X";
  throw Error(
    "Missing or unsupported printed operation cost: " + card.printingId,
  );
}
const records = [];
const sources = new Map();
for (const card of catalog) {
  const german = legacy.find((entry) => entry.cardId === card.catalogCardId);
  assert.equal(german?.printingId, card.printingId);
  assert.equal(german.sourceText, card.text);
  assert.equal(german.frameId, OPERATION_FRAME_ID);
  assert.deepEqual(german.sourceSubtypes, card.subtypes);
  assert.equal(german.art, `art/${card.printingId}.png`);
  assert.equal(german.rendered.full, `rendered/full/${card.printingId}.webp`);
  const playCost = printedOperationCost(card);
  assert.equal(german.playCost, playCost);
  assert.equal(german.rezCost, null);
  assert.equal(german.trashCost, null);
  const flavorText = getPublicCardView(card.catalogCardId).flavorText;
  assert.ok(card.title.trim() && card.text.trim());
  const orderedTypes = card.subtypes;
  const labels = orderedTypes.map((type) => {
    assert.ok(
      Object.hasOwn(subtypeLabels, type),
      "Unknown Operation subtype: " + type,
    );
    return subtypeLabels[type];
  });
  const typeLabel =
    "Operation" + (labels.length ? " – " + labels.join(" / ") : "");
  const artwork = {
    file: `${legacyRoot}/${german.art}`,
    sha256: german.artGeneration.sha256,
  };
  assert.match(artwork.sha256, /^[a-f0-9]{64}$/);
  const artBytes = await access.readArt(
    path.join(root, artwork.file),
    artwork.sha256,
    undefined,
    card.printingId,
    "art",
  );
  assert.equal(hash(artBytes), artwork.sha256);
  const germanFile = `${legacyRoot}/${german.rendered.full}`;
  const existingGermanFace = {
    file: germanFile,
    sha256: hash(
      await access.readGame(
        path.join(root, germanFile),
        german.rendered.fullSha256,
        german.rendered.fullByteSize,
        card.printingId,
        "de",
      ),
    ),
  };
  const spec = await readFile(
    path.join(
      root,
      `packages/cards/src/specs/${card.setId}/${card.printingId}.card-spec.ts`,
    ),
  );
  const record = {
    cardId: card.catalogCardId,
    printingId: card.printingId,
    sourceSetId: card.setId,
    collectorNumber: card.collectorNumber,
    title: { en: card.title, de: card.localizations.de.title },
    printedSpecSHA256: hash(spec),
    rulesTextSHA256: hash(card.text),
    ...(flavorText === undefined
      ? {}
      : { flavorText, flavorTextSHA256: hash(flavorText) }),
    subtypes: card.subtypes,
    frame: { id: OPERATION_FRAME_ID },
    typeLabel,
    header: {
      playCost,
    },
    artwork,
    existingGermanFace,
  };
  records.push(record);
  sources.set(record.cardId, {
    presentation: {
      id: `${card.printingId}-en`,
      title: card.title,
      rulesText: card.text,
      ...(flavorText === undefined ? {} : { flavorText }),
      typeLabel,
      sourceSubtypes: card.subtypes,
      playCost,
      locale: "en",
      footer: `${setLabels[card.setId]} / ${card.collectorNumber}`,
    },
    artBytes,
  });
}
if (process.argv.includes("--check")) {
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  assert.equal(manifest.status, "complete");
  assert.equal(manifest.schemaVersion, "generated-card-images-v1");
  assert.equal(manifest.imageFormat, "full_card");
  assert.equal(manifest.assetDirectory, assetDirectory);
  assert.equal(
    manifest.frameSHA256,
    frameSHA256,
    "Common render sources changed",
  );
  assert.equal(
    manifest.rendererSHA256,
    rendererSHA256,
    "Operation renderer changed",
  );
  assert.equal(manifest.cards.length, 38);
  // Activation adds the separately typeset French faces after the English render.
  const activated = manifest.languages.includes("fr");
  assert.deepEqual(manifest.languages, activated ? ["en", "fr"] : ["en"]);
  for (const expected of records) {
    const actual = manifest.cards.find(
      (card) => card.cardId === expected.cardId,
    );
    assert.ok(actual, `Missing Operation: ${expected.printingId}`);
    const { en, fr, ...binding } = actual;
    const title = { ...expected.title };
    if (activated) {
      title.fr = getPublicCardView(expected.cardId).localizations?.fr?.title;
      assert.ok(
        title.fr && fr,
        `Missing French Operation: ${expected.printingId}`,
      );
    } else {
      assert.equal(fr, undefined);
    }
    assert.deepEqual(
      binding,
      { ...expected, title },
      `Stale Operation source: ${expected.printingId}`,
    );
    for (const language of manifest.languages) {
      const face = actual[language];
      assert.match(face.sha256, /^[a-f0-9]{64}$/u);
      assert.equal(
        face.file,
        `${assetDirectory}/${actual.printingId}-${language}-${face.sha256.slice(0, 16)}.webp`,
      );
      const bytes = await access.readGame(
        path.join(root, "data/local-assets/card-images", face.file),
        face.sha256,
        face.byteSize,
        actual.printingId,
        language,
      );
      assert.equal(bytes.length, face.byteSize, face.file);
      assert.equal(hash(bytes), face.sha256, face.file);
      await validateFullCardImage(bytes, face.file);
    }
    assert.ok(en.layout.ruleFont >= 28 && en.layout.titleFont >= 38);
    assert.ok(en.layout.bottom <= en.layout.limit);
  }
  console.log(
    `Verified 38 Operations (${manifest.languages.join(", ")}), unchanged German faces, reused illustrations and current CardSpec/frame sources.`,
  );
  process.exit(0);
}
const measureOnly = process.argv.includes("--measure-only");
const cardIndex = process.argv.indexOf("--card");
const selectedId = cardIndex < 0 ? null : Number(process.argv[cardIndex + 1]);
const selected =
  selectedId === null
    ? records
    : records.filter((card) => card.cardId === selectedId);
assert.ok(selected.length > 0, `Unknown Operation: ${selectedId}`);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
  });
  await page.setContent("<html><body></body></html>");
  const layouts = [];
  for (const record of selected) {
    const { presentation, artBytes } = sources.get(record.cardId);
    const face = await renderOperationCardSvg(page, presentation, artBytes);
    const { ruleFont, titleFont, typeFont, bottom, limit, lines } = face.layout;
    assert.ok(ruleFont >= 28 && titleFont >= 38, record.printingId);
    assert.ok(bottom <= limit);
    assert.ok(lines.every((line) => line.width <= line.availableWidth + 0.01));
    layouts.push({
      cardId: record.cardId,
      title: record.title.en,
      ruleFont,
      titleFont,
      typeFont,
      bottom,
      limit,
      lineCount: lines.length,
    });
    if (measureOnly) continue;
    await mkdir(
      access.output("data/local-assets/card-images/" + assetDirectory),
      { recursive: true },
    );
    const temporary = access.output(
      "data/local-assets/card-images/" +
        assetDirectory +
        "/" +
        presentation.id +
        ".webp",
    );
    await writeCardFace(page, face, temporary);
    const bytes = await readFile(temporary);
    const sha256 = hash(bytes);
    const file = `${assetDirectory}/${presentation.id}-${sha256.slice(0, 16)}.webp`;
    await rename(
      temporary,
      access.output("data/local-assets/card-images/" + file),
    );
    record.en = {
      file,
      sha256,
      byteSize: bytes.length,
      layout: {
        ruleFont,
        titleFont,
        typeFont,
        bottom,
        limit,
        lineCount: lines.length,
      },
    };
    console.log(`Rendered ${record.printingId} EN`);
  }
  if (measureOnly) {
    console.log(
      JSON.stringify(
        {
          cards: selected.length,
          minRuleFont: Math.min(...layouts.map((x) => x.ruleFont)),
          minTitleFont: Math.min(...layouts.map((x) => x.titleFont)),
          tightest: layouts
            .toSorted((a, b) => a.ruleFont - b.ruleFont)
            .slice(0, 12),
        },
        null,
        2,
      ),
    );
  } else if (selectedId === null) {
    await mkdir(path.dirname(manifestFile), { recursive: true });
    await writeFile(
      `${manifestFile}.next`,
      await format(
        JSON.stringify(
          {
            schemaVersion: "generated-card-images-v1",
            status: "complete",
            imageFormat: "full_card",
            assetDirectory,
            languages: ["en"],
            sourceSetIds: sourceSets,
            sourceRegistry: "@netgrid/catalog#createRuntimeCardsById",
            frameSHA256,
            rendererSHA256,
            cards: records,
          },
          null,
          2,
        ) + "\n",
        { parser: "json" },
      ),
    );
    await rename(`${manifestFile}.next`, manifestFile);
  }
} finally {
  await browser.close();
}
