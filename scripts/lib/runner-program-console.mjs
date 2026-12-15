// Runner console family selected on 05 December 2026. Own vectors only.
import { xml } from "./card-frame-format.mjs";

export const CONSOLE_VARIANTS = {
  program: { accent: "#91c7ac", label: "Programm", screen: "#143330" },
  decoder: { accent: "#81d6ed", label: "Code Gate", screen: "#12343f" },
  wall: { accent: "#e1ba76", label: "Wall", screen: "#3b3020" },
  sentry: { accent: "#e99c91", label: "Sentry", screen: "#3a2229" },
  universal: { accent: "#c2adef", label: "Universal", screen: "#302741" },
};

/** The native CardSpec owns functional targets; titles and localized type lines do not. */
export function runnerConsoleKindForCardSpec(cardSpec) {
  if (cardSpec?.identity?.cardType !== "program")
    throw Error(
      "RUNNER_CONSOLE_BINDING_INVALID: a program CardSpec is required.",
    );
  const subtypes = cardSpec.engine?.characteristics?.subtypes;
  if (!Array.isArray(subtypes))
    throw Error(
      "RUNNER_CONSOLE_BINDING_INVALID: program subtypes are missing.",
    );
  if (!subtypes.includes("icebreaker")) return "program";
  const abilities = cardSpec.engine.icebreakerAbilities;
  if (!Array.isArray(abilities))
    throw Error(
      "RUNNER_CONSOLE_BINDING_INVALID: native Icebreaker abilities are missing.",
    );
  const targets = new Set();
  const addTarget = (target) => {
    // These native ICE specialties are all Sentries. A breaker restricted to
    // them still belongs to the Sentry console, rather than a universal one.
    if (["pit_bull", "hellhound", "bloodhound", "watchdog"].includes(target))
      target = "sentry";
    if (!["code_gate", "wall", "sentry"].includes(target))
      throw Error(`RUNNER_CONSOLE_TARGET_UNSUPPORTED: ${target}`);
    targets.add(target);
  };
  let flexible = false;
  let breaks = 0;
  for (const ability of abilities) {
    if (ability.kind !== "break_subroutine") continue;
    breaks++;
    const matcher = ability.matches;
    if (matcher?.kind === "ice_subtype") addTarget(matcher.subtype);
    else if (matcher?.kind === "ice_subtype_any_of") {
      if (!Array.isArray(matcher.subtypes) || matcher.subtypes.length === 0)
        throw Error(
          "RUNNER_CONSOLE_BINDING_INVALID: an explicit nonempty target list is required.",
        );
      matcher.subtypes.forEach(addTarget);
    } else if (
      [
        "any",
        "selected_ice_subtype",
        "ice_definition_any_of",
        "subroutine_tag",
        "subroutine_tag_any_of",
        "subroutine_traces",
      ].includes(matcher?.kind)
    )
      flexible = true;
    else throw Error(`RUNNER_CONSOLE_MATCHER_UNSUPPORTED: ${matcher?.kind}`);
  }
  // A strength-bound trash affects any current ICE but never breaks a routine.
  if (cardSpec.engine.runnerUtilityLongtail?.kind === "strength_bound_stealth_trash")
    return "universal";
  if (breaks === 0)
    throw Error(
      "RUNNER_CONSOLE_BINDING_INVALID: no native breaking ability is present.",
    );
  if (flexible || targets.size > 1) return "universal";
  return { code_gate: "decoder", wall: "wall", sentry: "sentry" }[
    [...targets][0]
  ];
}
const vRect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const vPath = (d, stroke, width = 2, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const vCircle = (x, y, r, fill, extra = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;

function consoleVariant(kind) {
  const variant = CONSOLE_VARIANTS[kind];
  if (!variant) throw Error(`Missing explicit console design binding: ${kind}`);
  return variant;
}

function seamMotif(s, kind, accent) {
  let out = "";
  if (kind === "program") {
    out += vPath(`M100 ${s + 12}H300l11-9h84l11 9h225`, "#dae0dd", 2.5);
    for (let i = 0; i < 5; i++)
      out += vRect(
        322 + i * 19,
        s + 13,
        11,
        8,
        i === 3 ? "#a2b9bc" : accent,
        'rx="1"',
      );
  } else if (kind === "decoder") {
    out += vPath(
      `M102 ${s + 11}H300l12-10h132l12 10h172M112 ${s + 23}h168l20-12h43m70 0h22l22 12h160`,
      accent,
      3,
    );
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 2; y++)
        if ((x + y) % 3 !== 0)
          out += vRect(350 + x * 12, s + 4 + y * 12, 7, 7, accent, 'rx="1"');
  } else if (kind === "wall") {
    out += vPath(
      `M100 ${s + 8}H300l18 13h122l18-13h173M103 ${s + 25}H285l17-12h33m86 0h33l17 12h157`,
      accent,
      3,
    );
    for (let i = 0; i < 3; i++)
      out += vRect(
        343 + i * 25,
        s + 3,
        19,
        23,
        i % 2 ? "#927343" : "#c0a376",
        'stroke="#3c3930" stroke-width="2"',
      );
    out += vPath(`M349 ${s + 9}h8m17 10h8m17-10h8`, "#f0d7a6", 2);
  } else if (kind === "sentry") {
    out += vPath(
      `M101 ${s + 18}H305l12-10 15 20 17-28 15 35 15-22 13 5H629`,
      accent,
      3.5,
    );
    out +=
      vCircle(
        441,
        s + 16,
        12,
        "#253137",
        `stroke="${accent}" stroke-width="2"`,
      ) + vCircle(441, s + 16, 4, accent);
  } else if (kind === "universal") {
    out += vPath(
      `M101 ${s + 7}H285l22 10h30l16 8m278-18H471l-22 10h-30l-16 8`,
      accent,
      3,
    );
    out += `<path d="M375 ${s - 2}l-18 17 18 18 18-18Z" fill="#3b3546" stroke="${accent}" stroke-width="3"/>`;
    out += vPath(`M375 ${s + 3}v24M363 ${s + 15}h24`, accent, 3);
  }
  return `<g data-console-seam="${kind}">${out}</g>`;
}

export function consoleProgramLayers(id, g, p, kind) {
  const variant = consoleVariant(kind),
    accent = variant.accent;
  const s = g.art.y + g.art.h,
    prefix = `${id}-runner`;
  const definitions =
    `<linearGradient id="${prefix}-console-metal" x1="0" y1="0" x2="1" y2=".4"><stop stop-color="#aeb8b9"/><stop offset=".15" stop-color="#596569"/><stop offset=".4" stop-color="#8d999c"/><stop offset=".66" stop-color="#404d53"/><stop offset="1" stop-color="#adb7b8"/></linearGradient>` +
    `<linearGradient id="${prefix}-console-bevel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c6d0ce"/><stop offset=".23" stop-color="#849294"/><stop offset=".64" stop-color="#526165"/><stop offset="1" stop-color="#293a3e"/></linearGradient>` +
    `<pattern id="${prefix}-console-brushed" width="83" height="7" patternUnits="userSpaceOnUse"><path d="M0 1H83M17 5H72" stroke="#ebf0ec" stroke-width="1" opacity=".14"/><path d="M4 3H51" stroke="#10202a" opacity=".17"/></pattern>`;
  const base =
    vRect(
      6,
      6,
      744,
      1044,
      `url(#${prefix}-console-metal)`,
      'rx="29" stroke="#829296" stroke-width="4"',
    ) +
    vRect(
      14,
      14,
      728,
      1028,
      `url(#${prefix}-console-brushed)`,
      'rx="23" stroke="#c5ceca" stroke-width="1"',
    ) +
    `<path d="M29 56l26-28h641l33 28v943l-27 30H55l-26-30Z" fill="#425359" stroke="#25383e" stroke-width="2"/>` +
    vRect(36, 36, 684, 988, "#101a1d", 'rx="7"') +
    vRect(40, s - 3, 676, 1009 - s, `url(#${prefix}-console-metal)`) +
    vRect(40, s - 3, 676, 1009 - s, `url(#${prefix}-console-brushed)`) +
    `<path d="M73 ${s + 43}H681l18 22V885H654a61 61 0 0 0-61 61 61 61 0 0 0 26 50H74l-16-18V${s + 61}Z" fill="#11191b" stroke="#849797" stroke-width="2"/>` +
    vRect(66, s + 46, 624, 41, "#2a393c") +
    vPath(`M70 ${s + 88}H686`, accent, 1, 'opacity=".62"');
  let overlay =
    `<path d="M38 ${s - 4}H718v33H451l-19 9H304l-18-9H38Z" fill="url(#${prefix}-console-bevel)" stroke="#a8b7b7" stroke-width="2.5"/>` +
    vRect(42, s - 2, 672, 30, `url(#${prefix}-console-brushed)`) +
    vCircle(54, s + 16, 23, "#394b4f", 'stroke="#b9c9c4" stroke-width="4"') +
    vCircle(54, s + 16, 12, "#0c2022", 'stroke="#596e70" stroke-width="2"') +
    vCircle(54, s + 16, 7, accent) +
    seamMotif(s, kind, accent) +
    `<path d="M42 38H615l-20 22v49H42Z" fill="#172225" stroke="#b0bfc0" stroke-width="3"/>` +
    vPath("M46 114H583l18-16", accent, 3) +
    vPath(`M705 ${s + 46}v71h-9v68h9v87h-9v70`, "#ced5cf", 3, 'opacity=".65"') +
    vPath("M43 973v28h104M720 884v118H617", "#b1bdbc", 3);
  for (let i = 0; i < 5; i++)
    overlay += vRect(652 + i * 10, s + 5, 5, 8 + (i % 3) * 5, accent);
  for (const y of [710, 781, 852, 923])
    overlay += vRect(
      38,
      y,
      15,
      7,
      "#253c40",
      'rx="1" stroke="#aab7b5" stroke-width="1"',
    );
  return { definitions, base, overlay };
}

export function consoleFieldSvg(id, kind, strength, locale = "en") {
  const variant = consoleVariant(kind),
    accent = variant.accent;
  const label = { de: "STÄRKE", en: "STRENGTH", fr: "FORCE" }[locale];
  if (!label) throw Error(`Unsupported console locale: ${locale}`);
  if (kind !== "program" && strength === null)
    throw Error(`Strength required for ${kind} console`);
  if (kind === "program" && strength !== null)
    throw Error("Decorative program console cannot print a strength");
  const prefix = `${id}-console`,
    cx = 654,
    cy = 946;
  let out =
    `<g data-console-display="${kind}"><defs><radialGradient id="${prefix}-glass"><stop stop-color="${variant.screen}"/><stop offset="1" stop-color="#09191f"/></radialGradient><clipPath id="${prefix}-screen"><circle cx="654" cy="946" r="44"/></clipPath></defs>` +
    vCircle(cx, cy, 49, "#1b3035", 'stroke="#52696c" stroke-width="1.5"') +
    vCircle(
      cx,
      cy,
      46,
      `url(#${prefix}-glass)`,
      `stroke="${accent}" stroke-width="2.5" data-console-aperture="true"`,
    ) +
    `<g clip-path="url(#${prefix}-screen)">`;
  if (kind === "program") {
    for (const x of [624, 640, 656, 672, 688])
      out += vPath(`M${x} 905v82`, "#4d8b83", 1, 'opacity=".45"');
    for (const y of [918, 934, 950, 966, 982])
      out += vPath(`M609 ${y}h91`, "#4d8b83", 1, 'opacity=".45"');
    out +=
      vRect(
        639,
        928,
        30,
        29,
        "#153b3c",
        `rx="3" stroke="${accent}" stroke-width="2.5"`,
      ) +
      vPath(
        "M647 935h13v13h-13ZM638 936h-13v-17h11M637 950h-17v17h14M670 936h16v-13M670 950h16v23h-19M652 927v-15M653 958v20",
        accent,
        2.5,
      ) +
      vCircle(636, 918, 3, "#dbd6a5") +
      vCircle(635, 968, 3, "#b9dbe0") +
      vCircle(686, 923, 3, "#cbae75") +
      vCircle(667, 973, 3, accent);
  } else if (kind === "decoder") {
    for (let x = 0; x < 6; x++)
      for (let y = 0; y < 5; y++)
        if ((x * 3 + y * 2) % 4 !== 0)
          out += vRect(
            618 + x * 13,
            910 + y * 14,
            7,
            8,
            (x + y) % 2 ? accent : "#3d879c",
            'opacity=".75"',
          );
    out += vPath(
      "M615 923h20v15h20v-28M671 909v29h20M615 966h20v19M677 964h14",
      accent,
      1.5,
    );
  } else if (kind === "wall") {
    for (let y = 0; y < 5; y++) {
      out += vRect(
        609,
        910 + y * 17,
        88,
        11,
        y % 2 ? "#795e38" : "#a48652",
        'stroke="#d4b17b" stroke-width="1"',
      );
      out += vPath(`M${y % 2 ? 636 : 662} ${910 + y * 17}v11`, "#292d29", 4);
    }
  } else if (kind === "sentry") {
    for (const r of [12, 26, 39])
      out += vCircle(
        cx,
        cy,
        r,
        "none",
        `stroke="${accent}" stroke-width="1.5" opacity=".7"`,
      );
    out +=
      `<path d="M654 946l-8-45a46 46 0 0 1 43 31Z" fill="${accent}" opacity=".23"/>` +
      vPath("M609 946h90M654 901v90", accent, 1.5, 'opacity=".7"') +
      vCircle(677, 922, 4, "#f4c597") +
      vCircle(629, 954, 3, accent);
  } else {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x1 = cx + Math.cos(a) * 20,
        y1 = cy + Math.sin(a) * 20,
        x2 = cx + Math.cos(a) * 41,
        y2 = cy + Math.sin(a) * 41;
      out += vPath(
        `M${x1} ${y1}L${x2} ${y2}`,
        accent,
        i % 2 ? 2 : 5,
        'opacity=".8"',
      );
    }
    out += vCircle(cx, cy, 30, "none", `stroke="${accent}" stroke-width="2"`);
  }
  if (kind !== "program")
    out += vRect(634, 943, 41, 43, "#071317", 'rx="7" opacity=".92"');
  out += `</g>`;
  out += vPath("M621 912a47 47 0 0 1 66 0", "#c0d0c8", 1.5, 'opacity=".65"');
  if (kind !== "program")
    out += `<text x="654" y="936" text-anchor="middle" fill="#e3ece7" stroke="#102126" stroke-width="2" paint-order="stroke" font-family="Arial" font-weight="700" font-size="13">${label}</text><text x="654" y="977" text-anchor="middle" fill="#f3f4df" font-family="Impact,Arial Narrow,Arial" font-size="49">${xml(strength)}</text>`;
  return out + `</g>`;
}
