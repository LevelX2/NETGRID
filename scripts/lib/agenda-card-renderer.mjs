import {
  cardSvg,
  geometry,
  WIDTH,
  HEIGHT,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";

export const AGENDA_FRAME_ID = "maintenance-window-agenda-v1";
export { WIDTH, HEIGHT };

/** One shared frame, symbol source and complete-text layout for published agendas. */
export async function renderAgendaCardSvg(page, source, artBytes) {
  for (const key of ["id", "title", "rulesText", "typeLabel", "footer"])
    if (typeof source[key] !== "string" || !source[key].trim())
      throw Error(`Missing agenda presentation field ${key}`);
  for (const key of ["advancementRequirement", "points"])
    if (!Number.isSafeInteger(source[key]) || source[key] < 0)
      throw Error(`Invalid printed agenda value ${key}: ${source.id}`);
  if (!["de", "en"].includes(source.locale))
    throw Error(`Unsupported agenda locale: ${source.locale}`);
  if (artBytes.readUInt32BE(0) !== 0x89504e47)
    throw Error(`Agenda illustration must be a PNG: ${source.id}`);
  const paragraphs = source.rulesText
    .split(/\n\s*\n/)
    .map((text) => text.replace(/\n/g, " "));
  const card = {
    ...source,
    family: "agenda",
    side: "corp",
    cost: source.advancementRequirement,
    costLabel: "ADV",
    pointsLabel: source.locale === "de" ? "PUNKTE" : "POINTS",
    strength: null,
    trash: null,
    paragraphs,
    ruleGroups: paragraphs.map((text) =>
      ruleTextGroups(text, { cardTitle: source.title }),
    ),
    geometry: geometry("agenda"),
  };
  const layouts = await layoutCardFaces(page, [card]);
  const layout = layouts[card.id];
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
