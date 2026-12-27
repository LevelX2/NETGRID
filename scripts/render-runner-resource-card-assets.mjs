import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
// Old-set Resource cards use the same normal frame, symbols and measured text as new cards.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { format } from "prettier";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { getPublicCardView } from "../packages/cards/src/server/index.ts";
import {
  cardSvg,
  normalCardGeometry,
  WIDTH,
  HEIGHT,
} from "../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./lib/card-face-layout.mjs";
import { ruleTextGroups } from "./lib/card-rule-symbols.mjs";
import { writeCardFace } from "./lib/corp-card-renderer.mjs";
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
const assetRoot = path.join(root, "data/card-assets/runner-resources");

const sourceSets = ["originalset-v1", "proteus", "classic"];
const setLabels = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const artManifest = JSON.parse(
  await readFile(path.join(assetRoot, "art/manifest.json"), "utf8"),
);
const catalog = Object.values(createRuntimeCardsById())
  .filter((c) => sourceSets.includes(c.setId) && c.type === "resource")
  .sort(
    (a, b) =>
      sourceSets.indexOf(a.setId) - sourceSets.indexOf(b.setId) ||
      a.collectorNumber.localeCompare(b.collectorNumber, "en", {
        numeric: true,
      }),
  );
assert.equal(catalog.length, 66);
assert.equal(artManifest.assets.length, 66);
assert.equal(new Set(artManifest.assets.map((a) => a.cardId)).size, 66);
const sourceCatalog = readAuthoringCatalog(root);
const renderPaths = renderingSourcePaths(sourceCatalog);
const frameSHA256 = hash(
  Buffer.concat(
    await Promise.all(
      renderPaths.map((file) => readFile(path.join(root, file))),
    ),
  ),
);
const rendererSHA256 = hash(await readFile(fileURLToPath(import.meta.url)));
const measureOnly = process.argv.includes("--measure-only");
const checkOnly = process.argv.includes("--check");
const cardOption = process.argv.indexOf("--card");
const requestedCard =
  cardOption < 0 ? null : Number(process.argv[cardOption + 1]);
const printed = [];
const cards = [];
for (const source of catalog) {
  const pub = getPublicCardView(source.catalogCardId);
  const art = artManifest.assets.find((a) => a.cardId === source.catalogCardId);
  assert.equal(art?.printingId, source.printingId);
  assert.equal(art.file, `${source.printingId}.png`);
  assert.ok(art.artPrompt?.trim());
  const spec = await readFile(
    path.join(
      root,
      `packages/cards/src/specs/${source.setId}/${source.printingId}.card-spec.ts`,
    ),
  );
  const record = {
    cardId: source.catalogCardId,
    printingId: source.printingId,
    sourceSetId: source.setId,
    collectorNumber: source.collectorNumber,
    printedSpecSHA256: hash(spec),
    title: {},
    subtypes: source.subtypes,
    unique: source.subtypes.includes("unique"),
    header: { installCost: source.numeric.installCost },
    artwork: { file: `art/${art.file}`, sha256: art.sha256 },
  };
  for (const locale of ["de", "en"]) {
    const text =
      locale === "de"
        ? pub.localizations?.de
        : { title: source.title, rulesText: source.text };
    assert.ok(
      text?.title?.trim() && text.rulesText?.trim(),
      `Missing ${locale} CardSpec text: ${source.printingId}`,
    );
    assert.equal(text.title, art.title[locale]);
    record.title[locale] = text.title;
    const subtypeLabels = {
      "base link": locale === "de" ? "Basis-Link" : "Base Link",
      "base-link": locale === "de" ? "Basis-Link" : "Base Link",
      base_link: locale === "de" ? "Basis-Link" : "Base Link",
      bbs: "BBS",
      connection: locale === "de" ? "Kontakt" : "Connection",
      position: "Position",
      unique: locale === "de" ? "Einzigartig" : "Unique",
      hidden: locale === "de" ? "Verdeckt" : "Hidden",
      random: locale === "de" ? "Zufall" : "Random",
      bad_publicity: "Bad Publicity",
      sabotage: "Sabotage",
    };
    const subtypes = source.subtypes.map((s) => {
      assert.ok(
        Object.hasOwn(subtypeLabels, s),
        `Unknown resource subtype: ${s}`,
      );
      return subtypeLabels[s];
    });
    assert.ok(Number.isSafeInteger(source.numeric.installCost));
    assert.equal(source.strengthModel.kind, "not_applicable");
    cards.push({
      id: `${source.printingId}-${locale}`,
      cardId: source.catalogCardId,
      locale,
      unique: source.subtypes.includes("unique"),
      title: text.title,
      rulesText: text.rulesText,
      family: "resource",
      side: "runner",
      cost: source.numeric.installCost,
      costLabel: locale === "de" ? "KOSTEN" : "COST",
      typeLabel: `${locale === "de" ? "Ressource" : "Resource"}${subtypes.length ? ` – ${subtypes.join(" / ")}` : ""}`,
      strength: null,
      points: null,
      trash: null,
      footer: `${setLabels[source.setId]} / ${source.collectorNumber}`,
      paragraphs: text.rulesText
        .split(/\n\s*\n/u)
        .map((p) => p.replace(/\n/gu, " ")),
      ruleGroups: text.rulesText.split(/\n\s*\n/u).map((p) =>
        ruleTextGroups(p, {
          cardTitle: text.title,
          cardType: "resource",
          cardTypeReferences: true,
        }),
      ),
      geometry: normalCardGeometry(source.catalogCardId, "resource"),
    });
  }
  printed.push(record);
}
if (checkOnly) {
  const manifest = JSON.parse(
    await readFile(path.join(assetRoot, "cards.images.json"), "utf8"),
  );
  assert.equal(
    manifest.frameSHA256,
    frameSHA256,
    "Renderer sources changed; rebuild the Resource faces",
  );
  assert.equal(
    manifest.rendererSHA256,
    rendererSHA256,
    "Resource renderer changed; rebuild the faces",
  );
  assert.equal(manifest.status, "complete");
  assert.equal(manifest.cards.length, 66);
  for (const expected of printed) {
    const actual = manifest.cards.find((c) => c.cardId === expected.cardId);
    assert.equal(
      actual?.printedSpecSHA256,
      expected.printedSpecSHA256,
      `Stale CardSpec: ${expected.printingId}`,
    );
    assert.deepEqual(actual.title, expected.title);
    assert.deepEqual(actual.subtypes, expected.subtypes);
    assert.equal(actual.unique, expected.unique);
    assert.deepEqual(actual.header, expected.header);
    assert.deepEqual(
      actual.artwork,
      expected.artwork,
      `Stale illustration binding: ${expected.printingId}`,
    );
    const art = await access.readArt(
      path.join(assetRoot, expected.artwork.file),
      expected.artwork.sha256,
      undefined,
      expected.printingId,
      "art",
    );
    assert.equal(hash(art), expected.artwork.sha256);
    for (const locale of ["de", "en"]) {
      const face = actual[locale];
      assert.equal(
        face.file,
        `generated-runner-resources/${actual.printingId}-${locale}-${face.sha256.slice(0, 16)}.webp`,
      );
      const bytes = await access.readGame(
        path.join(root, "data/local-assets/card-images", face.file),
        face.sha256,
        face.byteSize,
        actual.printingId,
        locale,
      );
      assert.equal(hash(bytes), face.sha256);
      await validateFullCardImage(bytes);
      assert.ok(face.layout.ruleFont >= 28);
    }
  }
  console.log(
    "Verified 66 Resource cards, 66 original illustrations, 132 complete DE/EN faces and current CardSpec/frame sources.",
  );
  process.exit(0);
}
if (requestedCard !== null) {
  assert.ok(
    printed.some((c) => c.cardId === requestedCard),
    `Unknown Resource: ${requestedCard}`,
  );
  for (let i = printed.length - 1; i >= 0; i--)
    if (printed[i].cardId !== requestedCard) printed.splice(i, 1);
  for (let i = cards.length - 1; i >= 0; i--)
    if (cards[i].cardId !== requestedCard) cards.splice(i, 1);
}
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
  });
  await page.setContent("<html><body></body></html>");
  const layouts = await layoutCardFaces(page, cards);
  const undersized = cards.filter((c) => layouts[c.id].belowProfileMinimum);
  if (undersized.length)
    throw Error(
      "RULE_TEXT_EXCEEDS_FRAME: " +
        undersized
          .map((c) => `${c.id}: ${layouts[c.id].ruleFont}px`)
          .join("; "),
    );
  if (measureOnly) {
    console.log(
      JSON.stringify({
        cards: 66,
        faces: 132,
        minRuleFont: Math.min(...Object.values(layouts).map((l) => l.ruleFont)),
        minTitleFont: Math.min(
          ...Object.values(layouts).map((l) => l.titleFont),
        ),
      }),
    );
    process.exitCode = 0;
  } else {
    await mkdir(
      access.output("data/local-assets/card-images/generated-runner-resources"),
      { recursive: true },
    );
    for (const record of printed) {
      const art = artManifest.assets.find((a) => a.cardId === record.cardId);
      assert.equal(
        art.generation.status,
        "complete",
        `Illustration pending: ${record.printingId}`,
      );
      const artBytes = await access.readArt(
        path.join(assetRoot, record.artwork.file),
        art.sha256,
        undefined,
        record.printingId,
        "art",
      );
      assert.equal(hash(artBytes), art.sha256);
      for (const locale of ["de", "en"]) {
        const card = cards.find(
            (c) => c.cardId === record.cardId && c.locale === locale,
          ),
          layout = layouts[card.id];
        const svg = cardSvg(card, layout, {
          illustration: "generated",
          artDataUrl: `data:image/png;base64,${artBytes.toString("base64")}`,
          artFit: "xMidYMid slice",
        });
        const temporary = access.output(
          "data/local-assets/card-images/generated-runner-resources/" +
            card.id +
            ".webp",
        );
        await writeCardFace(
          page,
          { svg, width: WIDTH, height: HEIGHT },
          temporary,
        );
        const bytes = await readFile(temporary),
          sha256 = hash(bytes),
          file = `generated-runner-resources/${card.id}-${sha256.slice(0, 16)}.webp`;
        await rename(
          temporary,
          access.output("data/local-assets/card-images/" + file),
        );
        record[locale] = {
          file,
          sha256,
          byteSize: bytes.length,
          layout: {
            ruleFont: layout.ruleFont,
            titleFont: layout.titleFont,
            typeFont: layout.typeFont,
            bottom: layout.bottom,
            limit: layout.limit,
            lineCount: layout.lines.length,
          },
        };
      }
      console.log(`Rendered ${record.printingId} DE/EN`);
    }
    if (requestedCard === null) {
      const manifestFile = access.textOutput(
        "data/card-assets/runner-resources/cards.images.json",
      );
      await writeFile(
        `${manifestFile}.next`,
        await format(
          JSON.stringify(
            {
              schemaVersion: "generated-card-images-v1",
              status: "complete",
              imageFormat: "full_card",
              sourceSetIds: sourceSets,
              assetDirectory: "generated-runner-resources",
              sourceRegistry: "@netgrid/catalog#createRuntimeCardsById",
              frameSHA256,
              rendererSHA256,
              cards: printed,
            },
            null,
            2,
          ) + "\n",
          { parser: "json" },
        ),
      );
      await rename(`${manifestFile}.next`, manifestFile);
    }
  }
} finally {
  await browser.close();
}
