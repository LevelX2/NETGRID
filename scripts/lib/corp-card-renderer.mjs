import {
  encodeFullCardImage,
  writeCardImageAtomically,
} from "../../packages/card-images/src/full-card-encoding.ts";
import {
  cardSvg,
  geometry,
  WIDTH,
  HEIGHT,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { regionRuleNote, ruleTextGroups } from "./card-rule-symbols.mjs";

export const AGENDA_FRAME_ID = "maintenance-window-agenda-v1";
export const UPGRADE_FRAME_ID = "maintenance-window-upgrade-v1";
export const ICE_FRAME_ID = "maintenance-window-ice-v1";
export const NODE_FRAME_ID = "maintenance-window-node-v1";
export const OPERATION_FRAME_ID = "maintenance-window-operation-v1";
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

export function renderNodeCardSvg(page, source, artBytes) {
  return renderCorpCardSvg(
    page,
    {
      ...source,
      family: "node",
      cost: source.rezCost,
      points: null,
      trash: source.trashCost,
    },
    artBytes,
  );
}

export function renderOperationCardSvg(page, source, artBytes) {
  return renderCorpCardSvg(
    page,
    {
      ...source,
      family: "operation",
      cost: source.playCost,
      points: null,
      trash: null,
    },
    artBytes,
  );
}

export function renderIceCardSvg(page, source, artBytes) {
  if (!["wall", "code_gate", "sentry"].includes(source.iceKind))
    throw Error(`Missing or ambiguous ICE frame subtype: ${source.id}`);
  return renderCorpCardSvg(
    page,
    {
      ...source,
      family: "ice",
      cost: source.rezCost,
      points: null,
      trash: null,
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
    : source.family === "ice"
      ? ["cost", "strength"]
      : source.family === "operation"
        ? ["cost"]
        : ["cost", "trash"])
    if (
      !(
        source[key] === "X" &&
        ((source.family === "ice" && key === "strength") ||
          (source.family === "operation" && key === "cost"))
      ) &&
      (!Number.isSafeInteger(source[key]) || source[key] < 0)
    )
      throw Error(
        `Invalid printed ${source.family} value ${key}: ${source.id}`,
      );
  if (!["de", "en"].includes(source.locale))
    throw Error(`Unsupported card locale: ${source.locale}`);
  if (source.family === "upgrade" && !Array.isArray(source.sourceSubtypes))
    throw Error(`Missing upgrade source subtypes: ${source.id}`);
  if (artBytes.length < 24 || artBytes.readUInt32BE(0) !== 0x89504e47)
    throw Error(`Card illustration must be a PNG: ${source.id}`);
  const ruleParagraphs = source.rulesText.split(/\n\s*\n/);
  const paragraphs = ruleParagraphs.map((text) => text.replace(/\n/g, " "));
  const ruleNote =
    source.family === "upgrade"
      ? regionRuleNote(source.sourceSubtypes, source.rulesText, source.id)
      : undefined;
  const card = {
    ...source,
    side: "corp",
    costLabel:
      source.family === "agenda"
        ? "ADV"
        : source.family === "operation"
          ? source.locale === "de"
            ? "KOSTEN"
            : "COST"
          : "REZ",
    pointsLabel: source.locale === "de" ? "PUNKTE" : "POINTS",
    strength: source.family === "ice" ? source.strength : null,
    paragraphs,
    ruleNote,
    ruleGroups: ruleParagraphs.map((text) =>
      ruleTextGroups(text, {
        cardTitle: source.title,
        cardType: source.family === "node" ? "asset" : source.family,
        cardTypeReferences: source.family === "upgrade",
      }),
    ),
    geometry: geometry(source.family, source.iceKind),
  };
  let layout = (await layoutCardFaces(page, [card]))[card.id];
  if (["node", "operation"].includes(source.family)) {
    // Measured long rules receive more room within the common type frame.
    for (const rulesInset of [60, 120, 180, 240, 280]) {
      if (!layout.belowProfileMinimum) break;
      card.geometry = geometry(source.family, undefined, { rulesInset });
      layout = (await layoutCardFaces(page, [card]))[card.id];
    }
  }
  if (layout.belowProfileMinimum)
    throw Error(
      `Published card text is below the frame minimum: ${source.id}: ${layout.ruleFont}px`,
    );
  const svg = cardSvg(card, layout, {
    illustration: "generated",
    artFit: source.artFit,
    artDataUrl: `data:image/png;base64,${artBytes.toString("base64")}`,
  });
  return { svg, layout, geometry: card.geometry, width: WIDTH, height: HEIGHT };
}

export async function writeCardFace(page, face, file) {
  await page.setViewportSize({ width: face.width, height: face.height });
  await page.setContent(
    `<html><head><meta charset="utf-8"><style>html,body{margin:0;width:${face.width}px;height:${face.height}px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${face.svg.replace(/<\?xml[^>]+>/, "")}</body></html>`,
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const png = await page.screenshot({ type: "png", omitBackground: true });
  if (file === undefined) return png;
  if (!file.endsWith(".png") && !file.endsWith(".webp"))
    throw Error(`Unsupported card image output: ${file}`);
  await writeCardImageAtomically(
    file,
    file.endsWith(".webp") ? await encodeFullCardImage(png) : png,
  );
}
