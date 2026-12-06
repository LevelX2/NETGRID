import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENDA_FRAME_ID,
  UPGRADE_FRAME_ID,
  ICE_FRAME_ID,
  NODE_FRAME_ID,
  OPERATION_FRAME_ID,
  WIDTH,
  HEIGHT,
  renderAgendaCardSvg,
  renderUpgradeCardSvg,
  renderIceCardSvg,
  renderNodeCardSvg,
  renderOperationCardSvg,
  writeCardFace,
} from "./lib/corp-card-renderer.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const skinRoot = path.join(repoRoot, "data", "card-assets", "localized", "de");
const cardsData = JSON.parse(
  await readFile(path.join(skinRoot, "cards.de.json"), "utf8"),
);
const setLabels = {
  "originalset-v1": "ORIGINALSET",
  proteus: "PROTEUS",
  classic: "CLASSIC",
};
if (!Array.isArray(cardsData.cards) || cardsData.cards.length === 0)
  throw Error("cards.de.json contains no renderable cards");
const index = process.argv.indexOf("--card");
const requestedCardId = index < 0 ? null : Number(process.argv[index + 1]);
const typeIndex = process.argv.indexOf("--type");
const requestedType = typeIndex < 0 ? null : process.argv[typeIndex + 1];
const setIndex = process.argv.indexOf("--set");
const requestedSet = setIndex < 0 ? null : process.argv[setIndex + 1];
if (requestedSet !== null && !Object.hasOwn(setLabels, requestedSet))
  throw Error(`Unsupported localized card set: ${requestedSet}`);
if (
  requestedType !== null &&
  !["agenda", "upgrade", "ice", "asset", "operation"].includes(requestedType)
)
  throw Error(`Unsupported localized card type: ${requestedType}`);
const cards = (
  requestedCardId === null
    ? cardsData.cards
    : cardsData.cards.filter((card) => card.cardId === requestedCardId)
).filter(
  (card) =>
    (requestedType === null || card.type === requestedType) &&
    (requestedSet === null || card.sourceSetId === requestedSet),
);
if (!cards.length)
  throw Error(`Unknown localized card id: ${process.argv[index + 1]}`);
for (const card of cards) {
  if (!Object.hasOwn(setLabels, card.sourceSetId))
    throw Error(`Missing localized source set: ${card.printingId}`);
  if (
    card.frameId !==
    {
      agenda: AGENDA_FRAME_ID,
      upgrade: UPGRADE_FRAME_ID,
      ice: ICE_FRAME_ID,
      asset: NODE_FRAME_ID,
      operation: OPERATION_FRAME_ID,
    }[card.type]
  )
    throw Error(
      `Unsupported localized card frame: ${card.printingId}: ${card.frameId}`,
    );
  if (
    card.art !== `art/${card.printingId}.png` ||
    card.rendered?.full !== `rendered/full/${card.printingId}.webp`
  )
    throw Error(`Invalid localized card image paths: ${card.printingId}`);
}
await mkdir(path.join(skinRoot, "rendered", "full"), { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  });
  for (const card of cards) {
    const art = await readFile(path.join(skinRoot, card.art));
    const render = {
      agenda: renderAgendaCardSvg,
      upgrade: renderUpgradeCardSvg,
      ice: renderIceCardSvg,
      asset: renderNodeCardSvg,
      operation: renderOperationCardSvg,
    }[card.type];
    const face = await render(
      page,
      {
        id: card.printingId,
        title: card.localizedTitle,
        rulesText: card.localizedRulesText,
        flavorText: card.localizedFlavorText,
        typeLabel: card.localizedTypeLabel,
        sourceSubtypes: card.sourceSubtypes,
        iceKind: card.frameSubtype,
        strength: card.strength,
        advancementRequirement: card.advancementRequirement,
        points: card.agendaPoints,
        rezCost: card.rezCost,
        trashCost: card.trashCost,
        playCost: card.playCost,
        locale: "de",
        footer: `${setLabels[card.sourceSetId]} / ${card.collectorNumber}`,
      },
      art,
    );
    await writeCardFace(page, face, path.join(skinRoot, card.rendered.full));
    console.log(
      `${card.cardId}: ${face.layout.ruleFont}px, complete German ${card.type} text`,
    );
  }
} finally {
  await browser.close();
}
