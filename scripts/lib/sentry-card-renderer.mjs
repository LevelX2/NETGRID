import { frameRuleSymbolSvg } from "./card-rule-symbols.mjs";
import { xml, WIDTH, HEIGHT, flavorTextSvg } from "./card-frame-format.mjs";
import {
  ICE_STRENGTH_FIELD,
  iceStrengthFieldSvg,
} from "./ice-strength-field.mjs";

export const SENTRY_GEOMETRY = {
  art: { x: 40, y: 42, w: 676, h: 522 },
  title: { x: 54, y: 98, width: 514, max: 57, min: 38 },
  type: {
    x: 90,
    y: 633,
    width: 598,
    max: 34,
    fontFamily: '"Times New Roman",serif',
    letterSpacing: -0.3,
  },
  rules: {
    x: 90,
    y: 676,
    width: 598,
    bottom: 982,
    max: 36,
    min: 28,
    fontFamily: '"Arial Narrow",Arial,sans-serif',
    lineHeight: 1.15,
    paragraphGap: 0.3,
    color: "#102c3e",
    exclusions: [
      {
        shape: "circle",
        edge: "left",
        cx: ICE_STRENGTH_FIELD.cx,
        cy: ICE_STRENGTH_FIELD.cy,
        radius: ICE_STRENGTH_FIELD.exclusionRadius,
        padding: ICE_STRENGTH_FIELD.padding,
      },
    ],
  },
};

export function sentryCardSvg(
  card,
  layout,
  artDataUrl,
  {
    mode = "filled",
    illustration = "generated",
    artFit = "xMidYMid slice",
  } = {},
) {
  if (card.iceKind !== "sentry")
    throw Error("A Sentry frame requires the printed Sentry subtype");
  const id = `mw-${card.id.replace(/[^a-z0-9-]/giu, "")}`;
  const g = SENTRY_GEOMETRY;
  let artwork;
  if (mode === "filled" && illustration === "generated") {
    if (!/^data:image\/(?:png|jpeg);base64,[a-z0-9+/=]+$/iu.test(artDataUrl))
      throw Error(`A card-bound illustration is required: ${card.id}`);
    if (
      !["xMidYMid slice", "xMinYMid slice", "xMaxYMid slice"].includes(artFit)
    )
      throw Error(`Invalid Sentry illustration fit: ${card.id}`);
    artwork = `<image data-field="art" x="${g.art.x}" y="${g.art.y}" width="${g.art.w}" height="${g.art.h}" clip-path="url(#${id}-art)" preserveAspectRatio="${artFit}" href="${artDataUrl}"/>`;
  } else if (mode !== "filled" || illustration === "placeholder") {
    artwork = `<rect data-field="art" x="${g.art.x}" y="${g.art.y}" width="${g.art.w}" height="${g.art.h}" fill="#163a50"/>`;
    if (mode !== "background")
      artwork +=
        '<text x="378" y="310" text-anchor="middle" fill="#a8c9da" font-family="Arial" font-size="30">ARTWORK</text>';
  } else
    throw Error(
      `Sentry frames require a bound illustration or explicit placeholder: ${card.id}`,
    );
  const rules =
    mode === "background"
      ? ""
      : layout.lines
          .flatMap((line) =>
            line.items.map((item) =>
              item.kind === "symbol"
                ? frameRuleSymbolSvg({
                    ...item,
                    color: g.rules.color,
                    creditStyle: "matte-black",
                  })
                : `<text x="${item.x}" y="${line.y}"${item.bold ? ' font-weight="700"' : ""}>${xml(item.text)}</text>`,
            ),
          )
          .join("");
  const cost = `<text x="677" y="92" text-anchor="middle" fill="#fbf9db" font-family="Impact,Arial Narrow,Arial" font-size="54">${xml(card.cost)}</text>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="${id}-title ${id}-desc">
  <title id="${id}-title">${xml(card.title)}</title><desc id="${id}-desc">${xml(card.rulesText)}</desc>
  <defs>
    <linearGradient id="${id}-paper" x2=".5" y2="1"><stop stop-color="#d6e8f0"/><stop offset=".55" stop-color="#c9dfe9"/><stop offset="1" stop-color="#9dc4d8"/></linearGradient>
    <pattern id="${id}-pixels" width="59" height="47" patternUnits="userSpaceOnUse"><path d="M0 13H21V0M35 0V31H59M0 38H42V47" fill="none" stroke="#cce8f1" opacity=".35" stroke-width="2"/><rect x="5" y="18" width="15" height="12" fill="#d5eaf2" opacity=".25"/></pattern>
    <pattern id="${id}-paper-lines" width="13" height="23" patternUnits="userSpaceOnUse"><path d="M3 0V23M8 3V19" stroke="#eff9fc" stroke-width="2" opacity=".14"/></pattern>
    <clipPath id="${id}-art"><rect x="${g.art.x}" y="${g.art.y}" width="${g.art.w}" height="${g.art.h}" rx="8"/></clipPath>
  </defs>
  <rect x="6" y="6" width="744" height="1044" rx="29" fill="#b8c5cb" stroke="#7c949f" stroke-width="4"/>
  <rect x="32" y="32" width="692" height="992" rx="10" fill="#102b40"/>
  ${artwork}
  <rect x="40" y="563" width="676" height="443" fill="#73aeca"/>
  <rect x="40" y="563" width="676" height="443" fill="url(#${id}-pixels)"/>
  <path d="M40 564H249l17 15h121l15-15H716v30H570v-11H439v17H298v-14H165v15H40Z" fill="#245e81" stroke="#143e60" stroke-width="3"/>
  <path d="M44 568H247l17 15h125l14-15H711" fill="none" stroke="#abd5e7" stroke-width="2"/>
  <path d="M77 599h99v-15h63v15h104v-12h70v12h91v-16h69v16h119l18 19v182h-9v61h9v126H77v-22H58V830h19v-76H58v-75h19Z" fill="url(#${id}-paper)" stroke="#244f72" stroke-width="5"/>
  <path d="M82 604h96v-15h57v15h110v-12h64v12h97v-16h63v16h121l15 16v174h-9v73h9v115H82" fill="none" stroke="#e1f3f8" stroke-width="1.5"/>
  <rect x="82" y="638" width="606" height="342" fill="url(#${id}-paper-lines)"/>
  <path d="M40 681h25v24H40m0 43h25v24H40m0 43h25v24H40m0 43h25v24H40" fill="#1f4d6b" stroke="#a1cadc" stroke-width="2"/>
  <path d="M38 38H629L583 114H38Z" fill="#091722" stroke="#91c8dc" stroke-width="4"/>
  <path d="M640 36H716V128l-39 16-37-15Z" fill="#173220" stroke="#8dac57" stroke-width="3"/>
  ${Array.from({ length: 7 }, (_, i) => `<path d="M${648 + i * 9} 40v${30 + (i % 3) * 10}" stroke="${i % 2 ? "#456c36" : "#9ebc50"}" stroke-width="3"/>`).join("")}
  ${
    mode === "background"
      ? ""
      : `<g id="${id}-field-title"><text x="${g.title.x}" y="${g.title.y}" fill="#f5f4e6" font-family="Impact,Arial Narrow,Arial" font-size="${layout.titleFont}">${xml(card.title)}</text></g>
  <g id="${id}-field-cost" data-field="rez">${cost}<text x="677" y="119" text-anchor="middle" fill="#c3d899" font-family="Arial" font-size="15" font-weight="700">REZ</text></g>
  <g id="${id}-field-type"><text data-field="type" x="${g.type.x}" y="${g.type.y}" font-family="${xml(g.type.fontFamily)}" font-size="${layout.typeFont}" font-weight="700" letter-spacing="${g.type.letterSpacing}" fill="${g.rules.color}">${xml(card.typeLabel)}</text></g>
  <g id="${id}-field-rules" data-field="rules" fill="${g.rules.color}" font-family="${xml(g.rules.fontFamily)}" font-size="${layout.ruleFont}">${rules}</g>
  ${layout.reminder ? `<g id="${id}-field-reminder" data-card-reminder="${layout.reminder.kind}" fill="${g.rules.color}" opacity=".85" font-family="${xml(layout.reminder.fontFamily)}" font-size="${layout.reminder.font}" font-style="${layout.reminder.italic ? "italic" : "normal"}">${layout.reminder.lines.map((line) => layout.reminder.kind === "printed" ? line.items.map(item => `<text x="${item.x}" y="${line.y}"${item.bold ? ' font-weight="700"' : ""}>${xml(item.text)}</text>`).join("") : `<text x="${line.x}" y="${line.y}">${xml(line.text)}</text>`).join("")}</g>` : ""}
  ${flavorTextSvg(layout.flavor, g.rules.color)}
  <g id="${id}-field-strength" data-field="strength">${iceStrengthFieldSvg(card.strength, id)}</g>
  <text x="400" y="1020" text-anchor="middle" fill="#b7ccd7" font-family="Arial" font-size="13" font-weight="700">${xml(card.footer !== undefined ? card.footer : mode === "blueprint" ? "MAINTENANCE WINDOW / FRAME BLUEPRINT" : `MAINTENANCE WINDOW / PLAYTEST ${card.draft} / ${card.id}`)}</text>`
  }
</svg>`;
}
