import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENDA_FRAME_ID,
  UPGRADE_FRAME_ID,
  WIDTH,
  HEIGHT,
  renderAgendaCardSvg,
  renderUpgradeCardSvg,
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
if (!Array.isArray(cardsData.cards) || cardsData.cards.length === 0)
  throw Error("cards.de.json contains no renderable cards");
const index = process.argv.indexOf("--card");
const requestedCardId = index < 0 ? null : Number(process.argv[index + 1]);
const cards =
  requestedCardId === null
    ? cardsData.cards
    : cardsData.cards.filter((card) => card.cardId === requestedCardId);
if (!cards.length)
  throw Error(`Unknown localized card id: ${process.argv[index + 1]}`);
for (const card of cards) {
  if (
    card.frameId !==
    { agenda: AGENDA_FRAME_ID, upgrade: UPGRADE_FRAME_ID }[card.type]
  )
    throw Error(
      `Unsupported localized card frame: ${card.printingId}: ${card.frameId}`,
    );
  if (
    card.art !== `art/${card.printingId}.png` ||
    card.rendered?.full !== `rendered/full/${card.printingId}.png`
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
    const render =
      card.type === "agenda" ? renderAgendaCardSvg : renderUpgradeCardSvg;
    const face = await render(
      page,
      {
        id: card.printingId,
        title: card.localizedTitle,
        rulesText: card.localizedRulesText,
        typeLabel: card.localizedTypeLabel,
        sourceSubtypes: card.sourceSubtypes,
        advancementRequirement: card.advancementRequirement,
        points: card.agendaPoints,
        rezCost: card.rezCost,
        trashCost: card.trashCost,
        locale: "de",
        footer: `ORIGINALSET / ${card.printingId.split("_")[2]}`,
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
