import {
  cardSvg,
  geometry,
  WIDTH,
  HEIGHT,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";

export const AGENDA_FRAME_ID = "maintenance-window-agenda-v1";
export const UPGRADE_FRAME_ID = "maintenance-window-upgrade-v1";
export { WIDTH, HEIGHT };

export function renderAgendaCardSvg(page, source, artBytes) {
  return renderCorpCardSvg(
    page,
    {
      ...source,
      family: "agenda",
      cost: source.advancementRequirement,
      points: source.points,
      trash: null,
    },
    artBytes,
  );
}

export function renderUpgradeCardSvg(page, source, artBytes) {
  return renderCorpCardSvg(
    page,
    {
      ...source,
      family: "upgrade",
      cost: source.rezCost,
      points: null,
      trash: source.trashCost,
    },
    artBytes,
  );
}

async function renderCorpCardSvg(page, source, artBytes) {
  for (const key of ["id", "title", "rulesText", "typeLabel", "footer"])
    if (typeof source[key] !== "string" || !source[key].trim())
      throw Error(`Missing ${source.family} presentation field ${key}`);
  for (const key of source.family === "agenda"
    ? ["cost", "points"]
    : ["cost", "trash"])
    if (!Number.isSafeInteger(source[key]) || source[key] < 0)
      throw Error(
        `Invalid printed ${source.family} value ${key}: ${source.id}`,
      );
  if (!["de", "en"].includes(source.locale))
    throw Error(`Unsupported card locale: ${source.locale}`);
  if (artBytes.length < 24 || artBytes.readUInt32BE(0) !== 0x89504e47)
    throw Error(`Card illustration must be a PNG: ${source.id}`);
  const paragraphs = source.rulesText
    .split(/\n\s*\n/)
    .map((text) => text.replace(/\n/g, " "));
  const card = {
    ...source,
    side: "corp",
    costLabel: source.family === "agenda" ? "ADV" : "REZ",
    pointsLabel: source.locale === "de" ? "PUNKTE" : "POINTS",
    strength: null,
    paragraphs,
    ruleGroups: paragraphs.map((text) =>
      ruleTextGroups(text, { cardTitle: source.title }),
    ),
    geometry: geometry(source.family),
  };
  const layout = (await layoutCardFaces(page, [card]))[card.id];
  if (layout.belowProfileMinimum)
    throw Error(
      `Published card text is below the frame minimum: ${source.id}: ${layout.ruleFont}px`,
    );
  const svg = cardSvg(card, layout, {
    illustration: "generated",
    artDataUrl: `data:image/png;base64,${artBytes.toString("base64")}`,
  });
  return { svg, layout, width: WIDTH, height: HEIGHT };
}

export async function writeCardFace(page, face, file) {
  await page.setViewportSize({ width: face.width, height: face.height });
  await page.setContent(
    `<html><head><meta charset="utf-8"><style>html,body{margin:0;width:${face.width}px;height:${face.height}px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${face.svg.replace(/<\?xml[^>]+>/, "")}</body></html>`,
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({ path: file, omitBackground: true });
}
