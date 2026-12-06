import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { chromium } from "@playwright/test";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  renderAgendaCardSvg,
  writeCardFace,
} from "./lib/corp-card-renderer.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestFile = path.join(
  root,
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
        catalog[entry.cardId]?.type === "agenda",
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
    if (card.type !== "agenda") continue;
    const candidates = artManifest.assets.filter(
      (art) =>
        art.artifactHash === entry.artifactHash &&
        art.title.de === card.localizations?.de?.title &&
        art.title.en === card.localizations?.en?.title,
    );
    if (candidates.length !== 1)
      throw Error(`Ambiguous or missing agenda art: ${entry.cardId}`);
    const art = candidates[0];
    const bytes = await readFile(path.join(artRoot, art.file));
    if (sha(bytes) !== art.sha256)
      throw Error(`Illustration checksum differs: ${entry.cardId}`);
    for (const locale of ["de", "en"]) {
      const text = card.localizations[locale];
      if (!text?.title || !text.rulesText)
        throw Error(`Missing published ${locale} agenda text: ${entry.cardId}`);
      const face = await renderAgendaCardSvg(
        page,
        {
          id: `${entry.printingId}-${locale}`,
          title: text.title,
          rulesText: text.rulesText,
          typeLabel: "Agenda",
          advancementRequirement: card.numeric.advancementRequirement,
          points: card.numeric.agendaPoints,
          locale,
          footer: `${locale === "de" ? "WARTUNGSFENSTER" : "MAINTENANCE WINDOW"} / ${art.cardId.slice(5).toUpperCase()}`,
        },
        bytes,
      );
      const temporary = path.join(
        assetRoot,
        `generated-maintenance-window/${entry.printingId}-${locale}.render.webp`,
      );
      await writeCardFace(page, face, temporary);
      const hash = sha(await readFile(temporary));
      const file = `generated-maintenance-window/${entry.printingId}-${locale}-${hash.slice(0, 16)}.webp`;
      await writeFile(path.join(assetRoot, file), await readFile(temporary));
      await unlink(temporary);
      oldFiles.push(entry[locale].file);
      entry[locale] = { file, sha256: hash };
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
if (selectedCardId === undefined)
  manifest.frameSHA256 = sha(
    JSON.stringify([
      {
        source: "frames.mjs",
        sha256: sha(
          await readFile(
            path.join(root, "docs/ui-designsets/maintenance-window/frames.mjs"),
          ),
        ),
      },
      {
        source: "card-rule-symbols.mjs",
        sha256: sha(
          await readFile(path.join(root, "scripts/lib/card-rule-symbols.mjs")),
        ),
      },
    ]),
  );
await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
const retained = new Set(
  manifest.cards.flatMap((entry) => [entry.de.file, entry.en.file]),
);
for (const old of oldFiles) {
  if (retained.has(old)) continue;
  if (!/^generated-maintenance-window\/[a-z0-9_-]+\.webp$/.test(old))
    throw Error(`Unexpected old image path: ${old}`);
  await unlink(path.join(assetRoot, old));
}
console.log(JSON.stringify(reports, null, 2));
