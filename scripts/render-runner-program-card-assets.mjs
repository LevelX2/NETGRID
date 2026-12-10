import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
// Old-set Programs use the same normal frame, symbols and measured text as new cards.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { format } from "prettier";
import germanMessages from "../apps/web/messages/de.json" with { type: "json" };
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { runnerConsoleKindForCardSpec } from "./lib/runner-program-console.mjs";
import { pathToFileURL } from "node:url";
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
const assetRoot = path.join(root, "data/card-assets/runner-programs");
const imageRoot = path.join(root, "data/local-assets/card-images");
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
  .filter((c) => sourceSets.includes(c.setId) && c.type === "program")
  .sort(
    (a, b) =>
      sourceSets.indexOf(a.setId) - sourceSets.indexOf(b.setId) ||
      Number(a.collectorNumber) - Number(b.collectorNumber),
  );
assert.equal(catalog.length, 105);
assert.equal(artManifest.assets.length, 105);
assert.equal(new Set(artManifest.assets.map((a) => a.cardId)).size, 105);
const sourceCatalog = readAuthoringCatalog(root);
const renderPaths = renderingSourcePaths(sourceCatalog);
const frameSHA256 = hash(
  Buffer.concat(
    await Promise.all(
      renderPaths.map((file) => readFile(path.join(root, file))),
    ),
  ),
);
const germanSubtypeLabels = {
  stealth: germanMessages.Cards.classification.subtype.stealth,
  noisy: germanMessages.Cards.classification.subtype.noisy,
};
const rendererSHA256 = hash(
  Buffer.concat([
    await readFile(fileURLToPath(import.meta.url)),
    Buffer.from(JSON.stringify(germanSubtypeLabels)),
  ]),
);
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
  const { cardSpec } = await import(
    pathToFileURL(
      path.join(
        root,
        `packages/cards/src/specs/${source.setId}/${source.printingId}.card-spec.ts`,
      ),
    ).href
  );
  const consoleKind = runnerConsoleKindForCardSpec(cardSpec);
  const family = source.subtypes.includes("icebreaker")
    ? "icebreaker"
    : "program";
  assert.equal(cardSpec.identity.cardDefinitionId, source.catalogCardId);
  assert.ok(Number.isSafeInteger(source.numeric.installCost));
  assert.ok(Number.isSafeInteger(source.numeric.memoryCost));
  const record = {
    cardId: source.catalogCardId,
    printingId: source.printingId,
    sourceSetId: source.setId,
    collectorNumber: source.collectorNumber,
    printedSpecSHA256: hash(spec),
    title: {},
    family,
    consoleKind,
    header: {
      installCost: source.numeric.installCost,
      memoryCost: source.numeric.memoryCost,
      strengthModel: source.strengthModel,
    },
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
      random: locale === "de" ? "Zufall" : "Random",
      daemon: "Daemon",
      "base link": locale === "de" ? "Basis-Link" : "Base Link",
      killer: "Killer",
      virus: "Virus",
      stealth: locale === "de" ? germanSubtypeLabels.stealth : "Stealth",
      worm: "Worm",
      noisy: locale === "de" ? germanSubtypeLabels.noisy : "Noisy",
      detection: "Detection",
      bad_publicity: locale === "de" ? "Schlechte Publicity" : "Bad Publicity",
    };
    const subtypes = source.subtypes
      .filter((s) => s !== "icebreaker")
      .map((s) => {
        assert.ok(
          Object.hasOwn(subtypeLabels, s),
          `Unknown Program subtype: ${s}`,
        );
        return subtypeLabels[s];
      });
    let strength = null;
    if (family === "icebreaker") {
      if (source.strengthModel.kind === "fixed")
        strength = source.strengthModel.value;
      else if (source.strengthModel.kind === "random_die") {
        assert.ok(
          Number.isSafeInteger(source.strengthModel.dieSides) &&
            source.strengthModel.dieSides > 0,
        );
        strength =
          (locale === "de" ? "W" : "D") + source.strengthModel.dieSides;
      } else
        throw Error(
          `UNSUPPORTED_PRINTED_PROGRAM_STRENGTH: ${source.printingId}`,
        );
    } else assert.equal(source.strengthModel.kind, "not_applicable");
    cards.push({
      id: `${source.printingId}-${locale}`,
      cardId: source.catalogCardId,
      locale,
      title: text.title,
      rulesText: text.rulesText,
      family,
      consoleKind,
      side: "runner",
      cost: source.numeric.installCost,
      costLabel: locale === "de" ? "KOSTEN" : "COST",
      typeLabel: `${locale === "de" ? "Programm" : "Program"}${family === "icebreaker" ? " – Icebreaker" : ""}${subtypes.length ? ` – ${subtypes.join(" / ")}` : ""} – ${source.numeric.memoryCost} MU`,
      strength,
      points: null,
      trash: null,
      footer: `${setLabels[source.setId]} / ${source.collectorNumber}`,
      paragraphs: text.rulesText
        .split(/\n\s*\n/u)
        .map((p) => p.replace(/\n/gu, " ")),
      ruleGroups: text.rulesText.split(/\n\s*\n/u).map((p) =>
        ruleTextGroups(p, {
          cardTitle: text.title,
          cardType: "program",
          cardTypeReferences: true,
        }),
      ),
      geometry: normalCardGeometry(source.catalogCardId, family),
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
    "Renderer sources changed; rebuild the Program faces",
  );
  assert.equal(
    manifest.rendererSHA256,
    rendererSHA256,
    "Program renderer changed; rebuild the faces",
  );
  assert.equal(manifest.status, "complete");
  assert.equal(manifest.cards.length, 105);
  for (const expected of printed) {
    const actual = manifest.cards.find((c) => c.cardId === expected.cardId);
    assert.equal(
      actual?.printedSpecSHA256,
      expected.printedSpecSHA256,
      `Stale CardSpec: ${expected.printingId}`,
    );
    assert.deepEqual(actual.title, expected.title);
    assert.equal(actual.family, expected.family);
    assert.equal(actual.consoleKind, expected.consoleKind);
    assert.deepEqual(actual.header, expected.header);
    assert.deepEqual(
      actual.artwork,
      expected.artwork,
      `Stale illustration binding: ${expected.printingId}`,
    );
    const art = await readFile(path.join(assetRoot, expected.artwork.file));
    assert.equal(hash(art), expected.artwork.sha256);
    for (const locale of ["de", "en"]) {
      const face = actual[locale];
      assert.equal(
        face.file,
        `generated-runner-programs/${actual.printingId}-${locale}-${face.sha256.slice(0, 16)}.webp`,
      );
      const bytes = await readFile(path.join(imageRoot, face.file));
      assert.equal(hash(bytes), face.sha256);
      await validateFullCardImage(bytes);
      assert.ok(face.layout.ruleFont >= 28);
    }
  }
  console.log(
    "Verified 105 Programs, 105 original illustrations, 210 complete DE/EN faces and current CardSpec/frame sources.",
  );
  process.exit(0);
}
if (requestedCard !== null) {
  assert.ok(
    printed.some((c) => c.cardId === requestedCard),
    `Unknown Program: ${requestedCard}`,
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
        cards: 105,
        faces: 210,
        minRuleFont: Math.min(...Object.values(layouts).map((l) => l.ruleFont)),
        minTitleFont: Math.min(
          ...Object.values(layouts).map((l) => l.titleFont),
        ),
      }),
    );
    process.exitCode = 0;
  } else {
    await mkdir(path.join(imageRoot, "generated-runner-programs"), {
      recursive: true,
    });
    for (const record of printed) {
      const art = artManifest.assets.find((a) => a.cardId === record.cardId);
      assert.equal(
        art.generation.status,
        "complete",
        `Illustration pending: ${record.printingId}`,
      );
      const artBytes = await readFile(
        path.join(assetRoot, record.artwork.file),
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
        const temporary = path.join(
          imageRoot,
          `generated-runner-programs/${card.id}.webp`,
        );
        await writeCardFace(
          page,
          { svg, width: WIDTH, height: HEIGHT },
          temporary,
        );
        const bytes = await readFile(temporary),
          sha256 = hash(bytes),
          file = `generated-runner-programs/${card.id}-${sha256.slice(0, 16)}.webp`;
        await rename(temporary, path.join(imageRoot, file));
        record[locale] = {
          file,
          sha256,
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
      const manifestFile = path.join(assetRoot, "cards.images.json");
      await writeFile(
        `${manifestFile}.next`,
        await format(
          JSON.stringify(
            {
              schemaVersion: "generated-card-images-v1",
              status: "complete",
              imageFormat: "full_card",
              sourceSetIds: sourceSets,
              assetDirectory: "generated-runner-programs",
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
