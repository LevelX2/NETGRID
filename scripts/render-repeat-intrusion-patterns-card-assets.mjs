import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { format } from "prettier";
import germanMessages from "../apps/web/messages/de.json" with { type: "json" };
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { cardSpecSourceRefByDefinitionId } from "../packages/cards/src/engine/index.ts";
import { getPublicCardView } from "../packages/cards/src/server/index.ts";
import {
  encodeFullCardImage,
  writeCardImageAtomically,
} from "../packages/card-images/src/full-card-encoding.ts";
import {
  cardSvg,
  normalCardGeometry,
  WIDTH,
  HEIGHT,
} from "../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./lib/card-face-layout.mjs";
import { regionRuleNote, ruleTextGroups } from "./lib/card-rule-symbols.mjs";
import { writeCardFace } from "./lib/corp-card-renderer.mjs";
import { runnerConsoleKindForCardSpec } from "./lib/runner-program-console.mjs";
import {
  assertRipImpactGlyphs,
  bindRipImpactTitle,
  preflightRipImpact,
  ripTitleSelector,
} from "./lib/rip-title-font.mjs";
import {
  assertRipPartialRenderSafe,
  verifyExistingRipFaces,
} from "./lib/rip-existing-faces.mjs";

import {
  assertRipPreviewFields,
  createRipPreviewDirectory,
  parseRipPreview,
  previewCount,
  ripPreviewGallery,
} from "./lib/rip-untitled-preview.mjs";

const setId = "repeat-intrusion-patterns";
const root = fileURLToPath(new URL("../", import.meta.url));
const access = cardAssetRenderAccess(root, {
  write: !process.argv.includes("--check"),
});
const assetRoot = path.join(root, "data/card-assets", setId);
const imageRoot =
  access.workspace.mode === "draft"
    ? access.output("data/local-assets/card-images")
    : path.join(root, "data/local-assets/card-images");
const imageDirectory = `generated-${setId}`;
const manifestPath = access.textOutput(
  "data/card-assets/" + setId + "/cards.images.json",
);
const languages = ["de", "en"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const preview = parseRipPreview(process.argv.slice(2));
const checkOnly = process.argv.includes("--check");
const newOnly = process.argv.includes("--only-new");
const families = {
  agenda: { de: "Agenda", en: "Agenda", cost: "advancementRequirement" },
  ice: { de: "Ice", en: "Ice", cost: "rezCost" },
  node: { de: "Node", en: "Node", cost: "rezCost" },
  upgrade: { de: "Upgrade", en: "Upgrade", cost: "rezCost" },
  operation: { de: "Operation", en: "Operation" },
  prep: { de: "Prep", en: "Prep" },
  program: { de: "Programm", en: "Program", cost: "installCost" },
  icebreaker: {
    de: "Programm – Icebreaker",
    en: "Program – Icebreaker",
    cost: "installCost",
  },
  hardware: { de: "Hardware", en: "Hardware", cost: "installCost" },
  resource: { de: "Ressource", en: "Resource", cost: "installCost" },
};
const subtypeLabels = {
  license: ["Lizenz", "License"],
  bbs: ["BBS", "BBS"],
  asset: ["Anlage", "Asset"],
  research: ["Forschung", "Research"],
  gray_ops: [germanMessages.Cards.classification.subtype.gray_ops, "Gray Ops"],
  "black ops": [
    germanMessages.Cards.classification.subtype.black_ops,
    "Black Ops",
  ],
  transactions: ["Transaktionen", "Transactions"],
  bad_publicity: ["Schlechte Publicity", "Bad Publicity"],
  sysop: ["Sysop", "Sysop"],
  ambush: ["Hinterhalt", "Ambush"],
  ai: ["KI", "AI"],
  sentry: ["Sentry", "Sentry"],
  bloodhound: ["Bloodhound", "Bloodhound"],
  watchdog: ["Watchdog", "Watchdog"],
  random: ["Zufall", "Random"],
  deckrash: ["DecKrash", "DecKrash"],
  ap: ["AP", "AP"],
  black_ice: ["Black ICE", "Black ICE"],
  brainwipe: ["Brainwipe", "Brainwipe"],
  sword: ["Sword", "Sword"],
  zombie: ["Zombie", "Zombie"],
  hellbolt: ["Hellbolt", "Hellbolt"],
  code_gate: ["Code Gate", "Code Gate"],
  wall: ["Wall", "Wall"],
  killer: ["Killer", "Killer"],
  "base link": ["Basis-Link", "Base Link"],
  stealth: [germanMessages.Cards.classification.subtype.stealth, "Stealth"],
  cybernetics: ["Kybernetik", "Cybernetics"],
  deck: ["Deck", "Deck"],
  chip: ["Chip", "Chip"],
  cyberpunk: ["Cyberpunk", "Cyberpunk"],
  sabotage: ["Sabotage", "Sabotage"],
  rockerboy: ["Rockerboy", "Rockerboy"],
  media: ["Medien", "Media"],
  cop: ["Cop", "Cop"],
  netrunner: ["Netrunner", "Netrunner"],
  medtech: ["Medtech", "Medtech"],
  tech: ["Tech", "Tech"],
  territory: ["Territorium", "Territory"],
  fixer: ["Fixer", "Fixer"],
  hidden: ["Verborgen", "Hidden"],
  nomad: ["Nomad", "Nomad"],
  unique: ["Einzigartig", "Unique"],
  solo: ["Solo", "Solo"],
  region: ["Region", "Region"],
  noisy: ["Auffällig", "Noisy"],
  rip: ["RIP", "RIP"],
  virus: ["Virus", "Virus"],
};

const artwork = await readFile(path.join(assetRoot, "art/manifest.json"));
const { assets } = JSON.parse(artwork);
const catalog = Object.values(createRuntimeCardsById())
  .filter((card) => card.setId === setId)
  .sort((a, b) => a.catalogCardId - b.catalogCardId);
assert.equal(assets.length, catalog.length);
if (preview)
  assert.equal(
    catalog.length,
    previewCount,
    "The untitled preview is scoped to the existing 124 printings.",
  );
const assetsByPrinting = new Map(
  assets.map((asset) => [asset.printingId, asset]),
);
assert.equal(assetsByPrinting.size, assets.length);
const artworkBindingsByPrinting = Object.fromEntries(
  // Bind the original hash and any per-printing crop or other render input.
  assets.map((asset) => [asset.printingId, hash(JSON.stringify(asset))]),
);
const authoringCatalog = JSON.parse(
  await readFile(
    new URL(
      "../docs/architecture/card-rules/card-authoring-sources.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
assert.equal(
  authoringCatalog.schemaVersion,
  "netgrid-card-authoring-sources-v1",
);
const renderPaths = [
  authoringCatalog.rendering.frames,
  ...authoringCatalog.rendering.dependencies,
  "scripts/lib/corp-card-renderer.mjs",
  "scripts/lib/rip-title-font.mjs",
  "scripts/lib/rip-existing-faces.mjs",
];
const sourceHashes = {
  artworkManifest: hash(artwork),
  germanStealthLabel: hash(subtypeLabels.stealth[0]),
  germanOpsLabels: hash(
    JSON.stringify([subtypeLabels.gray_ops[0], subtypeLabels["black ops"][0]]),
  ),
  renderer: hash(await readFile(fileURLToPath(import.meta.url))),
  frames: hash(
    Buffer.concat(
      await Promise.all(
        renderPaths.map((file) => readFile(path.join(root, file))),
      ),
    ),
  ),
};

const cards = [];
for (const source of catalog) {
  const {
    catalogCardId: cardId,
    printingId,
    numeric,
    subtypes,
    strengthModel,
  } = source;
  const asset = assetsByPrinting.get(printingId);
  assert.equal(
    asset?.file,
    `${printingId}.png`,
    `Artwork binding: ${printingId}`,
  );
  assert.ok(asset.prompt?.trim(), `Artwork prompt missing: ${printingId}`);
  const artPath = path.join(assetRoot, "art", asset.file);
  const art = await access.readArt(
    artPath,
    asset.sha256,
    asset.byteSize,
    printingId,
    "art",
  );
  assert.equal(hash(art), asset.sha256, `Artwork changed: ${printingId}`);
  assert.equal(
    art.readUInt32BE(0),
    0x89504e47,
    `Artwork must be PNG: ${printingId}`,
  );

  const { sourcePath } = cardSpecSourceRefByDefinitionId(cardId);
  const specPath = path.join(root, sourcePath);
  const spec = await readFile(specPath);
  const { cardSpec } = await import(pathToFileURL(specPath).href);
  assert.equal(cardSpec.identity.cardDefinitionId, cardId);
  const pub = getPublicCardView(cardId);
  const consoleKind =
    source.type === "program"
      ? runnerConsoleKindForCardSpec(cardSpec)
      : undefined;
  const family =
    source.type === "asset" && subtypes.includes("node")
      ? "node"
      : source.type === "program" && subtypes.includes("icebreaker")
        ? "icebreaker"
        : source.type === "event"
          ? "prep"
          : source.type;
  const profile = families[family];
  assert.ok(profile, `Unsupported frame type: ${printingId}`);
  const iceKind = subtypes.find((subtype) =>
    ["sentry", "code_gate", "wall"].includes(subtype),
  );
  const strength = strengthModel.kind === "fixed" ? strengthModel.value : null;
  const cost =
    (family === "operation" || family === "prep") &&
    source.playCost?.kind === "fixed"
      ? source.playCost.credits
      : numeric[profile.cost];
  assert.ok(
    Number.isSafeInteger(cost) && cost >= 0,
    `Missing printed cost: ${printingId}`,
  );
  if (family === "ice")
    assert.ok(iceKind, `Missing ICE profile: ${printingId}`);
  if (family === "ice" || family === "icebreaker")
    assert.ok(
      Number.isSafeInteger(strength),
      `Missing strength: ${printingId}`,
    );

  const record = {
    cardId,
    printingId,
    printedSpecSHA256: hash(spec),
    title: {},
  };
  const faces = languages.map((locale, index) => {
    const text = locale === "de" ? pub.localizations?.de : pub;
    assert.ok(
      text?.title?.trim() && text.rulesText?.trim(),
      `Missing CardSpec text: ${printingId}/${locale}`,
    );
    const labels = subtypes
      .filter((subtype) => subtype !== "node" && subtype !== "icebreaker")
      .map((subtype) => {
        assert.ok(
          Object.hasOwn(subtypeLabels, subtype),
          `Missing printed subtype: ${subtype}`,
        );
        return subtypeLabels[subtype][index];
      });
    const isProgram = source.type === "program";
    if (isProgram) assert.ok(Number.isSafeInteger(numeric.memoryCost));
    const typeLabel =
      profile[locale] +
      (labels.length
        ? (family === "ice" ? "-" : " – ") + labels.join(" / ")
        : "") +
      (isProgram ? ` – ${numeric.memoryCost} MU` : "");
    const paragraphs = text.rulesText.split(/\n\s*\n/u);
    record.title[locale] = text.title;
    const geometry = normalCardGeometry(cardId, family, iceKind);
    // Keep the complete, unabridged loss-condition reminder in the standard
    // agenda window, without shrinking the type below the published minimum.
    if (cardId === 1101) geometry.rules.lineHeight = 1.05;
    // Keep the full German conditions in the standard rule windows.
    if (
      locale === "de" &&
      ["RIP-C048", "RIP-C050", "RIP-C074", "RIP-C075"].includes(
        source.collectorNumber,
      )
    ) {
      geometry.rules.fontFamily = '"Arial Narrow",Arial,sans-serif';
      geometry.rules.lineHeight = 1.04;
    }
    if (locale === "de" && source.collectorNumber === "RIP-C025")
      geometry.rules.lineHeight = 1.06;
    return {
      id: `${printingId}-${locale}`,
      locale,
      family,
      iceKind,
      consoleKind,
      side: source.side,
      title: text.title,
      paragraphs: paragraphs.map((paragraph) => paragraph.replace(/\n/gu, " ")),
      rulesText: text.rulesText,
      flavorText: text.flavorText,
      ruleNote: regionRuleNote(
        subtypes,
        text.rulesText,
        `${printingId}-${locale}`,
      ),
      ruleGroups: paragraphs.map((paragraph) =>
        ruleTextGroups(paragraph, {
          cardTitle: text.title,
          cardType: source.type,
          cardTypeReferences: true,
          germanRipTerms: locale === "de",
        }),
      ),
      typeLabel,
      cost,
      costLabel:
        { agenda: "ADV", ice: "REZ", node: "REZ", upgrade: "REZ" }[family] ??
        (locale === "de" ? "KOSTEN" : "COST"),
      strength,
      points: numeric.agendaPoints,
      pointsLabel: locale === "de" ? "PUNKTE" : "POINTS",
      trash: numeric.trashCost,
      footer: `REPEAT INTRUSION PATTERNS / ${source.collectorNumber}`,
      geometry,
    };
  });
  cards.push(
    preview
      ? { record, artPath, artSHA256: asset.sha256, faces }
      : { record, art, faces },
  );
}

// The production manifest also contains the separately typeset French edition.
// Validate that edition before comparing the DE/EN printing with its sources.
async function printedRecord(card) {
  const { de, en, fr, title, ...printed } = card;
  if (!Object.hasOwn(card, "fr")) return { ...printed, title };
  const { fr: frenchTitle, ...titles } = title;
  const expected = getPublicCardView(card.cardId).localizations?.fr?.title;
  assert.ok(
    expected && frenchTitle === expected,
    `RIP French title changed: ${card.printingId}`,
  );
  assert.match(fr.sha256, /^[a-f0-9]{64}$/u);
  const file = `${imageDirectory}/${card.printingId}-fr-${fr.sha256.slice(0, 16)}.webp`;
  assert.equal(fr.file, file);
  assert.equal(
    hash(
      await access.readGame(
        path.join(root, "data/local-assets/card-images", file),
        fr.sha256,
        fr.byteSize,
        card.printingId,
        "fr",
      ),
    ),
    fr.sha256,
    file,
  );
  return { ...printed, title: titles };
}

if (checkOnly) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const byteCount = await verifyExistingRipFaces(
    manifest,
    path.join(root, "data/local-assets/card-images"),
    (file, face, card, locale) =>
      access.readGame(
        file,
        face.sha256,
        face.byteSize,
        card.printingId,
        locale,
      ),
  );
  console.log(`RIP_EXISTING_CARD_BYTES_VERIFIED ${byteCount}`);
  assert.deepEqual(
    manifest.sourceHashes,
    sourceHashes,
    "Render sources changed.",
  );
  assert.deepEqual(
    await Promise.all(manifest.cards.map(printedRecord)),
    cards.map(({ record }) => record),
    "CardSpec or printing changed.",
  );
  assert.deepEqual(
    manifest.artworkBindingsByPrinting,
    artworkBindingsByPrinting,
    "RIP artwork binding changed.",
  );
  console.log(`RIP_CARD_FACES_VERIFIED ${cards.length * languages.length}`);
} else {
  const previous = newOnly
    ? JSON.parse(await readFile(manifestPath, "utf8"))
    : undefined;
  if (previous) {
    await verifyExistingRipFaces(
      previous,
      path.join(root, "data/local-assets/card-images"),
      (file, face, card, locale) =>
        access.readGame(
          file,
          face.sha256,
          face.byteSize,
          card.printingId,
          locale,
        ),
    );
    assertRipPartialRenderSafe(
      previous,
      sourceHashes,
      artworkBindingsByPrinting,
      cards.map(({ record }) => record),
    );
  }
  const previousById = new Map(
    (previous?.cards ?? []).map((card) => [card.cardId, card]),
  );
  const renderBatch = cards.filter(
    ({ record }) => !previousById.has(record.cardId),
  );
  for (const { record } of cards) {
    const prior = previousById.get(record.cardId);
    if (!prior) continue;
    const { de, en } = prior;
    const printed = await printedRecord(prior);
    assert.deepEqual(
      printed,
      record,
      `Retained printed specification changed: ${record.printingId}`,
    );
    record.de = de;
    record.en = en;
  }
  const launch = () =>
    chromium.launch({
      headless: true,
      args: ["--mute-audio"],
      ...(process.env.NETGRID_CARD_CHROMIUM_PATH
        ? { executablePath: process.env.NETGRID_CARD_CHROMIUM_PATH }
        : {}),
    });
  let browser = await launch();
  try {
    let page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
    });
    const cdp = preview ? null : await page.context().newCDPSession(page);
    const renderFaces = renderBatch.flatMap(({ faces }) => faces);
    if (!preview && renderFaces.length) {
      const fonts = await preflightRipImpact(page, cdp, renderFaces);
      console.log(`RIP_TITLE_PLATFORM_FONTS ${fonts.join(", ")}`);
    }
    const layouts = await layoutCardFaces(
      page,
      preview
        ? renderFaces.map((face) => ({ ...face, title: "" }))
        : renderFaces,
    );
    const overflows = renderFaces
      .filter(({ id }) => layouts[id].belowProfileMinimum)
      .map(({ id }) => `${id} (${layouts[id].ruleFont}px)`);
    assert.equal(
      overflows.length,
      0,
      `RULE_TEXT_EXCEEDS_FRAME: ${overflows.join(", ")}`,
    );
    let destination = imageRoot;
    if (preview) {
      if (access.workspace.mode === "draft") {
        const parent = access.output(
          "docs/ui-designsets/repeat-intrusion-patterns-preview",
        );
        assert.equal(path.dirname(preview), parent, "RIP_PREVIEW_DRAFT_PATH");
        assert.match(path.basename(preview), /^[a-z0-9_-]+$/i);
        await mkdir(parent, { recursive: true });
        await mkdir(preview);
        destination = preview;
      } else destination = await createRipPreviewDirectory(root, preview);
    }
    const directory = preview ? "cards" : imageDirectory;
    await mkdir(
      preview
        ? path.join(destination, directory)
        : access.output("data/local-assets/card-images/" + directory),
      { recursive: true },
    );
    let previewPrintings = 0;
    const reopenPreviewBrowser = async () => {
      await browser.close();
      browser = await launch();
      page = await browser.newPage({
        viewport: { width: WIDTH, height: HEIGHT },
      });
    };
    for (const { art, artPath, artSHA256, faces, record } of renderBatch) {
      // Cap long-run Chromium state at one printing while keeping one worker.
      // PNG data is read one printing at a time in this offline export.
      if (preview) {
        if (previewPrintings++ % 8 === 0) await reopenPreviewBrowser();
        else {
          await page.close();
          page = await browser.newPage({
            viewport: { width: WIDTH, height: HEIGHT },
          });
        }
      }
      const artBytes = preview
        ? await access.readArt(
            artPath,
            artSHA256,
            undefined,
            record.printingId,
            "art",
          )
        : art;
      if (preview)
        assert.equal(
          hash(artBytes),
          artSHA256,
          `Artwork changed: ${record.printingId}`,
        );
      const artDataUrl = `data:image/png;base64,${artBytes.toString("base64")}`;
      for (const face of faces) {
        const layout = layouts[face.id];
        const frame = cardSvg(preview ? { ...face, title: "" } : face, layout, {
          illustration: "generated",
          artDataUrl,
        });
        const svg = preview ? frame : bindRipImpactTitle(frame, face, layout);
        let png;
        for (let attempt = 0; ; attempt++) {
          try {
            png = await writeCardFace(page, {
              svg,
              width: WIDTH,
              height: HEIGHT,
            });
            if (preview) await assertRipPreviewFields(page, face, layout);
            else
              await assertRipImpactGlyphs(
                cdp,
                ripTitleSelector(face.id),
                face.id,
              );
            break;
          } catch (error) {
            if (
              !preview ||
              attempt >= 2 ||
              !/Page crashed|Target page, context or browser has been closed/u.test(
                error.message,
              )
            )
              throw error;
            console.warn(`RIP_PREVIEW_BROWSER_RETRY ${face.id} ${attempt + 1}`);
            await reopenPreviewBrowser();
          }
        }
        const webp = await encodeFullCardImage(png);
        const sha256 = hash(webp);
        const file = preview
          ? `${directory}/${face.id}-untitled-preview.webp`
          : `${directory}/${face.id}-${sha256.slice(0, 16)}.webp`;
        await writeCardImageAtomically(
          preview
            ? path.join(destination, file)
            : access.output("data/local-assets/card-images/" + file),
          webp,
        );
        record[face.locale] = preview
          ? {
              file,
              sha256,
              language: face.locale,
              finalTitle: record.title[face.locale],
              dimensions: { width: WIDTH, height: HEIGHT },
              titleProfile: {
                family: face.family,
                ...(face.iceKind ? { iceKind: face.iceKind } : {}),
                ...face.geometry.title,
                fontFamily: "Impact",
              },
            }
          : { file, sha256, byteSize: webp.length };
        console.log(
          `${face.id}: ${layout.ruleFont}px${preview ? " " + sha256 : ""}`,
        );
      }
    }
    const manifest = {
      schemaVersion: "generated-set-card-images-v1",
      setId,
      imageFormat: "full_card",
      sourceHashes,
      artworkBindingsByPrinting,
      ...(previous
        ? Object.fromEntries(
            Object.entries(previous).filter(
              ([key]) =>
                ![
                  "schemaVersion",
                  "setId",
                  "imageFormat",
                  "sourceHashes",
                  "artworkBindingsByPrinting",
                  "cards",
                ].includes(key),
            ),
          )
        : {}),
      cards: cards.map(({ record }) => record),
    };
    if (preview) {
      const completed = manifest.cards.flatMap(({ de, en }) => [
        de.file,
        en.file,
      ]);
      assert.equal(new Set(completed).size, previewCount * languages.length);
      const previewManifest = {
        ...manifest,
        schemaVersion: "netgrid-rip-untitled-preview-v1",
        imageFormat: "untitled_preview",
        activate: false,
        previewRendererSHA256: hash(
          await readFile(
            new URL("./lib/rip-untitled-preview.mjs", import.meta.url),
          ),
        ),
        width: WIDTH,
        height: HEIGHT,
        printingCount: previewCount,
        imageCount: completed.length,
      };
      await writeCardImageAtomically(
        path.join(destination, "index.html"),
        Buffer.from(ripPreviewGallery(manifest.cards)),
      );
      await writeCardImageAtomically(
        path.join(destination, "manifest.json"),
        Buffer.from(
          await format(JSON.stringify(previewManifest), { parser: "json" }),
        ),
      );
      console.log(
        `RIP_UNTITLED_PREVIEW_VERIFIED ${completed.length} ${destination}`,
      );
    } else {
      await writeCardImageAtomically(
        manifestPath,
        Buffer.from(await format(JSON.stringify(manifest), { parser: "json" })),
      );
    }
  } finally {
    await browser.close();
  }
}
