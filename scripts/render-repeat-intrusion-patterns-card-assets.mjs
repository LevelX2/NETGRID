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
import { ruleTextGroups } from "./lib/card-rule-symbols.mjs";
import { writeCardFace } from "./lib/corp-card-renderer.mjs";
import { runnerConsoleKindForCardSpec } from "./lib/runner-program-console.mjs";

const setId = "repeat-intrusion-patterns";
const root = fileURLToPath(new URL("../", import.meta.url));
const assetRoot = path.join(root, "data/card-assets", setId);
const imageRoot = path.join(root, "data/local-assets/card-images");
const imageDirectory = `generated-${setId}`;
const manifestPath = path.join(assetRoot, "cards.images.json");
const languages = ["de", "en"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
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
  gray_ops: ["Gray Ops", "Gray Ops"],
  "black ops": ["Black Ops", "Black Ops"],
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
  "base link": ["Basisverbindung", "Base Link"],
  stealth: [germanMessages.Cards.classification.subtype.stealth, "Stealth"],
  cybernetics: ["Kybernetik", "Cybernetics"],
  deck: ["Deck", "Deck"],
  chip: ["Chip", "Chip"],
  cyberpunk: ["Cyberpunk", "Cyberpunk"],
  nomad: ["Nomad", "Nomad"],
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
const assetsByPrinting = new Map(
  assets.map((asset) => [asset.printingId, asset]),
);
assert.equal(assetsByPrinting.size, assets.length);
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
];
const sourceHashes = {
  artworkManifest: hash(artwork),
  germanStealthLabel: hash(subtypeLabels.stealth[0]),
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
  const art = await readFile(path.join(assetRoot, "art", asset.file));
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
    // Keep all three WNS-Lizenz paragraphs in the ordinary Resource window.
    if (printingId === "repeat_intrusion_patterns_rip-c052") {
      geometry.rules.lineHeight = 1.02;
    }
    if (printingId === "repeat_intrusion_patterns_rip-c057" && locale === "de")
      geometry.title.min = 33;
    if (printingId === "repeat_intrusion_patterns_rip-r075") {
      geometry.rules.lineHeight = 1.09;
      geometry.rules.paragraphGap = 0.32;
    }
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
      ruleGroups: paragraphs.map((paragraph) =>
        ruleTextGroups(paragraph, {
          cardTitle: text.title,
          cardType: source.type,
          cardTypeReferences: true,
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
  cards.push({ record, art, faces, artPlacement: asset.artPlacement });
}

if (checkOnly) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  assert.deepEqual(
    manifest.sourceHashes,
    sourceHashes,
    "Render sources changed.",
  );
  assert.deepEqual(
    manifest.cards.map(({ de, en, ...record }) => record),
    cards.map(({ record }) => record),
    "CardSpec or printing changed.",
  );
  for (const card of manifest.cards) {
    for (const locale of languages) {
      const face = card[locale];
      assert.match(face.sha256, /^[a-f0-9]{64}$/u);
      assert.equal(
        face.file,
        `${imageDirectory}/${card.printingId}-${locale}-${face.sha256.slice(0, 16)}.webp`,
      );
      assert.equal(
        hash(await readFile(path.join(imageRoot, face.file))),
        face.sha256,
      );
    }
  }
  console.log(`RIP_CARD_FACES_VERIFIED ${cards.length * languages.length}`);
} else {
  const previous = newOnly
    ? JSON.parse(await readFile(manifestPath, "utf8"))
    : undefined;
  const previousById = new Map(
    (previous?.cards ?? []).map((card) => [card.cardId, card]),
  );
  const renderBatch = cards.filter(
    ({ record }) => !previousById.has(record.cardId),
  );
  for (const { record } of cards) {
    const prior = previousById.get(record.cardId);
    if (!prior) continue;
    const { de, en, ...printed } = prior;
    assert.deepEqual(
      printed,
      record,
      `Retained printed specification changed: ${record.printingId}`,
    );
    for (const [locale, face] of Object.entries({ de, en })) {
      assert.match(face.sha256, /^[a-f0-9]{64}$/u);
      assert.equal(
        face.file,
        `${imageDirectory}/${record.printingId}-${locale}-${face.sha256.slice(0, 16)}.webp`,
      );
      assert.equal(
        hash(await readFile(path.join(imageRoot, face.file))),
        face.sha256,
      );
      record[locale] = face;
    }
  }
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.NETGRID_CARD_CHROMIUM_PATH
      ? { executablePath: process.env.NETGRID_CARD_CHROMIUM_PATH }
      : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
    });
    const layouts = await layoutCardFaces(
      page,
      renderBatch.flatMap(({ faces }) => faces),
    );
    for (const { faces } of renderBatch) {
      for (const face of faces) {
        const layout = layouts[face.id];
        assert.ok(
          !layout.belowProfileMinimum,
          `RULE_TEXT_EXCEEDS_FRAME: ${face.id} (${layout.ruleFont}px)`,
        );
      }
    }
    await mkdir(path.join(imageRoot, imageDirectory), { recursive: true });
    for (const { art, faces, record, artPlacement } of renderBatch) {
      const artDataUrl = `data:image/png;base64,${art.toString("base64")}`;
      for (const face of faces) {
        const layout = layouts[face.id];
        const svg = cardSvg(face, layout, {
          illustration: "generated",
          artDataUrl,
          ...(artPlacement ? { artPlacement } : {}),
        });
        const webp = await encodeFullCardImage(
          await writeCardFace(page, { svg, width: WIDTH, height: HEIGHT }),
        );
        const sha256 = hash(webp);
        const file = `${imageDirectory}/${face.id}-${sha256.slice(0, 16)}.webp`;
        await writeCardImageAtomically(path.join(imageRoot, file), webp);
        record[face.locale] = { file, sha256 };
        console.log(`${face.id}: ${layout.ruleFont}px`);
      }
    }
    const manifest = {
      schemaVersion: "generated-set-card-images-v1",
      setId,
      imageFormat: "full_card",
      sourceHashes,
      ...(previous
        ? Object.fromEntries(
            Object.entries(previous).filter(
              ([key]) =>
                ![
                  "schemaVersion",
                  "setId",
                  "imageFormat",
                  "sourceHashes",
                  "cards",
                ].includes(key),
            ),
          )
        : {}),
      cards: cards.map(({ record }) => record),
    };
    await writeCardImageAtomically(
      manifestPath,
      Buffer.from(await format(JSON.stringify(manifest), { parser: "json" })),
    );
  } finally {
    await browser.close();
  }
}
