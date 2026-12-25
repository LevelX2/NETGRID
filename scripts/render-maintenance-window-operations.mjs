import { collectProductionBindings } from "./lib/card-production-bindings.mjs";
import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import {
  getPublicCardView,
  getPublicPrintingView,
} from "../packages/cards/src/server/index.ts";
import { chromium } from "@playwright/test";
import { readFile, writeFile, unlink, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  renderOperationCardSvg,
  writeCardFace,
} from "./lib/corp-card-renderer.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const access = cardAssetRenderAccess(root, { write: true });
const currentProduction =
  access.workspace.mode === "git"
    ? null
    : await collectProductionBindings({
        root,
        verifyFiles: false,
        requireComplete: true,
      });
const manifestFile = access.textOutput(
  "data/card-assets/maintenance-window/cards.images.json",
);
const assetRoot = path.join(root, "data/local-assets/card-images");
const artRoot = path.join(
  root,
  "docs/ui-designsets/maintenance-window-studio/art",
);
const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
const artManifest = JSON.parse(
  await readFile(path.join(artRoot, "manifest.json"), "utf8"),
);
const catalog = createRuntimeCardsById();
const cardArgument = process.argv.indexOf("--card-id");
const selectedCardId =
  cardArgument < 0 ? undefined : Number(process.argv[cardArgument + 1]);
if (
  cardArgument >= 0 &&
  (!Number.isSafeInteger(selectedCardId) ||
    !manifest.cards.some(
      (entry) =>
        entry.cardId === selectedCardId &&
        catalog[entry.cardId]?.type === "operation",
    ))
)
  throw Error("--card-id must name a published Maintenance Window agenda.");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const oldFiles = [],
  reports = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const entry of manifest.cards) {
    if (selectedCardId !== undefined && entry.cardId !== selectedCardId)
      continue;
    const card = catalog[entry.cardId];
    if (
      !card ||
      card.printingId !== entry.printingId ||
      card.setId !== manifest.setId
    )
      throw Error(`Published card binding differs: ${entry.cardId}`);
    if (card.type !== "operation") continue;
    const printing = getPublicPrintingView(entry.printingId);
    if (!printing?.collectorNumber?.trim() || printing.setId !== manifest.setId)
      throw Error(
        `Missing or invalid printed collector number: ${entry.cardId}`,
      );
    const printedCard = getPublicCardView(entry.cardId);
    if (!printedCard)
      throw Error(`Missing canonical card text: ${entry.cardId}`);
    if (
      card.playCost?.kind !== "fixed" ||
      card.playCost.credits !== card.numeric.cost
    )
      throw Error(`Unsupported published Operation cost: ${entry.cardId}`);
    // The published artifact hash binds the illustration; CardSpecs own titles.
    let art, bytes;
    if (access.workspace.mode === "git") {
      const candidates = artManifest.assets.filter(
        (art) => art.artifactHash === entry.artifactHash,
      );
      if (candidates.length !== 1)
        throw Error(`Ambiguous or missing operation art: ${entry.cardId}`);
      art = candidates[0];
      bytes = await readFile(path.join(artRoot, art.file));
      if (sha(bytes) !== art.sha256)
        throw Error(`Illustration checksum differs: ${entry.cardId}`);
    } else {
      const selected = currentProduction.bindings.filter(
        (b) => b.printingId === entry.printingId && b.role === "art",
      );
      if (selected.length !== 1)
        throw Error("MW_PRODUCTION_ART_BINDING:" + entry.printingId);
      const bound = selected[0];
      bytes = await access.readArt(
        path.join(root, bound.sourcePath),
        bound.sha256,
        bound.byteSize,
        entry.printingId,
        "art",
      );
      art = {
        cardId: "card:" + card.collectorNumber.toLowerCase(),
        sha256: bound.sha256,
      };
    }
    for (const locale of ["de", "en"]) {
      const text = printedCard.localizations?.[locale];
      if (!text?.title || !text.rulesText)
        throw Error(
          `Missing published ${locale} operation text: ${entry.cardId}`,
        );
      const face = await renderOperationCardSvg(
        page,
        {
          id: `${entry.printingId}-${locale}`,
          title: text.title,
          rulesText: text.rulesText,
          flavorText: text.flavorText,
          typeLabel: "Operation",
          playCost: card.playCost.credits,
          locale,
          footer: `${locale === "de" ? "WARTUNGSFENSTER" : "MAINTENANCE WINDOW"} / ${printing.collectorNumber}`,
        },
        bytes,
      );
      const temporary = access.output(
        "data/local-assets/card-images/generated-maintenance-window/" +
          entry.printingId +
          "-" +
          locale +
          ".render.webp",
      );
      await mkdir(path.dirname(temporary), { recursive: true });
      await writeCardFace(page, face, temporary);
      const rendered = await readFile(temporary),
        hash = sha(rendered);
      const file = `generated-maintenance-window/${entry.printingId}-${locale}-${hash.slice(0, 16)}.webp`;
      await writeFile(
        access.output("data/local-assets/card-images/" + file),
        rendered,
      );
      await unlink(temporary);
      oldFiles.push(entry[locale].file);
      entry[locale] = { file, sha256: hash, byteSize: rendered.length };
      reports.push({
        cardId: entry.cardId,
        locale,
        title: text.title,
        font: face.layout.ruleFont,
        belowMinimum: face.layout.belowProfileMinimum,
      });
    }
  }
} finally {
  await browser.close();
}
if (selectedCardId === undefined) {
  const catalog = JSON.parse(
    await readFile(
      path.join(
        root,
        "docs/architecture/card-rules/card-authoring-sources.json",
      ),
      "utf8",
    ),
  );
  const sources = [catalog.rendering.frames, ...catalog.rendering.dependencies];
  manifest.frameSHA256 = sha(
    JSON.stringify(
      await Promise.all(
        sources.map(async (file) => ({
          source: file,
          sha256: sha(await readFile(path.join(root, file))),
        })),
      ),
    ),
  );
}
await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
const retained = new Set(
  manifest.cards.flatMap((entry) => [entry.de.file, entry.en.file]),
);
// Never remove original selected assets or protected production dependencies from a draft.
for (const old of access.workspace.mode === "git" ? oldFiles : []) {
  if (retained.has(old)) continue;
  if (!/^generated-maintenance-window\/[a-z0-9_-]+\.webp$/.test(old))
    throw Error(`Unexpected old image path: ${old}`);
  await unlink(path.join(assetRoot, old));
}
console.log(JSON.stringify(reports, null, 2));
