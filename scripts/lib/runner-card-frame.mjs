// Runner frames selected on 05 December 2026. Own vectors only.
import {
  CONSOLE_VARIANTS,
  consoleProgramLayers,
  consoleFieldSvg,
} from "./runner-program-console.mjs";

export const RUNNER_FRAME_PROFILES = {
  program: {
    label: "Programm",
    material: "Metallische Bedienkonsole",
    accent: "#91c7ac",
    edge: "#87989c",
    ink: "#e2e8e8",
    paper: "#11191b",
  },
  icebreaker: {
    label: "Icebreaker",
    material: "Metallkonsole · typgebundene Stärkeanzeige",
    accent: "#81d6ed",
    edge: "#87989c",
    ink: "#e2e8e8",
    paper: "#11191b",
  },
  hardware: {
    label: "Hardware",
    material: "Dunkler Stahl · Messingbeschläge",
    accent: "#c6a557",
    edge: "#86734d",
    ink: "#efe1c4",
    paper: "#1a1711",
  },
  resource: {
    label: "Ressource",
    material: "Oliv · runde Spangen und Kabelzüge",
    accent: "#c1ce9b",
    edge: "#859a64",
    ink: "#e0e8c9",
    paper: "#182214",
  },
  prep: {
    label: "Prep",
    material: "Aubergine · Kupfersteg und Kontaktmodul",
    accent: "#c6aed3",
    edge: "#88719a",
    ink: "#e3e9df",
    paper: "#241a30",
  },
};

const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const path = (d, stroke, width = 2, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const circle = (x, y, r, fill, extra = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;

function screw(x, y, bronze = false) {
  const bright = bronze ? "#b89b63" : "#8f9e94";
  return (
    circle(x, y, 16, "#080c0a", 'stroke="#070a08" stroke-width="4"') +
    circle(x, y, 12, bright, 'stroke="#30382d" stroke-width="2"') +
    path(`M${x - 6} ${y + 6}l12-12`, "#20261e", 4)
  );
}

function hardwareLayers(id, g, p) {
  const s = g.art.y + g.art.h;
  const prefix = `${id}-runner`;
  const definitions =
    `<linearGradient id="${prefix}-steel" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#6c6d62"/><stop offset=".18" stop-color="#242924"/><stop offset=".5" stop-color="#575c50"/><stop offset=".72" stop-color="#1e2520"/><stop offset="1" stop-color="#777a66"/></linearGradient>` +
    `<linearGradient id="${prefix}-brass" x1="0" y1="0" x2="1" y2=".4"><stop stop-color="#51452d"/><stop offset=".34" stop-color="#b39859"/><stop offset=".62" stop-color="#6c5831"/><stop offset="1" stop-color="#c0a365"/></linearGradient>` +
    `<pattern id="${prefix}-brushed" width="84" height="9" patternUnits="userSpaceOnUse"><path d="M0 2H84M16 7H65" stroke="#ded5b3" opacity=".1"/><path d="M0 5H49" stroke="#050b07" opacity=".3"/></pattern>` +
    `<pattern id="${prefix}-warning" width="38" height="38" patternUnits="userSpaceOnUse"><rect width="38" height="38" fill="#111710"/><path d="M-19 38L19 0h19L0 38ZM19 38L38 19v19Z" fill="#efbb35"/><path d="M-19 38L19 0M19 38L38 19" stroke="#ffe17b" stroke-width="2"/></pattern>`;
  const base =
    rect(
      6,
      6,
      744,
      1044,
      `url(#${prefix}-steel)`,
      'rx="29" stroke="#554c35" stroke-width="4"',
    ) +
    rect(
      14,
      14,
      728,
      1028,
      `url(#${prefix}-brushed)`,
      'rx="23" stroke="#a39467" stroke-width="1"',
    ) +
    rect(32, 32, 692, 992, "#0b100c", 'rx="8"') +
    rect(40, s - 2, 676, 1008 - s, `url(#${prefix}-steel)`) +
    rect(40, s - 2, 676, 1008 - s, `url(#${prefix}-brushed)`) +
    `<path d="M72 ${s + 46}H680l12 15V982l-14 17H72l-12-17V${s + 61}Z" fill="${p.paper}" stroke="#8e7543" stroke-width="2"/>` +
    rect(66, s + 49, 620, 38, "#423722") +
    path(`M73 ${s + 88}H679`, p.accent, 2);
  let overlay =
    `<path d="M40 ${s - 5}H715v39H525l-16-14H230l-19 14H40Z" fill="url(#${prefix}-brass)" stroke="#171e16" stroke-width="4"/>` +
    path(
      `M82 ${s + 3}H665M82 ${s + 12}H227l13-10h254l13 10h155`,
      "#d2ba77",
      2,
    ) +
    `<path d="M40 38H615v58l-18 18H40Z" fill="#181b13" stroke="#b59d64" stroke-width="3"/>` +
    rect(42, 42, 7, 67, "#8b7041") +
    screw(52, s + 20, true) +
    screw(701, s + 20, true) +
    screw(52, 985, true) +
    screw(701, 985, true);
  for (let i = 0; i < 6; i++) {
    const y = 728 + i * 38;
    overlay += rect(
      39,
      y,
      16,
      10,
      "#080d08",
      'rx="2" stroke="#6e704c" stroke-width="1"',
    );
  }
  overlay += `<g data-runner-ornament="hardware-warning-rail"><path d="M692 718h26v243l-7 8h-19Z" fill="url(#${prefix}-warning)" stroke="#a58b43" stroke-width="1.5"/></g>`;
  overlay += path("M65 997H584l20-13h76", "#8f7e4c", 4);
  return { definitions, base, overlay };
}

function prepLayers(id, g, p) {
  const s = g.art.y + g.art.h,
    prefix = `${id}-runner`;
  const c = {
    edge: "#88719a",
    dark: "#241a30",
    shell: "#54415f",
    mid: "#2c2037",
    light: "#c6aed3",
    ink: "#18121f",
  };
  const definitions = `<linearGradient id="${prefix}-prep-shell" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.shell}"/><stop offset=".42" stop-color="${c.dark}"/><stop offset=".8" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.shell}"/></linearGradient><linearGradient id="${prefix}-prep-copper" x1="0" y1="0" x2="1" y2=".6"><stop stop-color="#62432d"/><stop offset=".36" stop-color="#d5a375"/><stop offset=".63" stop-color="#926140"/><stop offset="1" stop-color="#c4a16d"/></linearGradient>`;
  const base =
    rect(
      6,
      6,
      744,
      1044,
      `url(#${prefix}-prep-shell)`,
      `rx="29" stroke="${c.edge}" stroke-width="4"`,
    ) +
    rect(
      18,
      18,
      720,
      1020,
      "none",
      `rx="19" stroke="${c.light}" stroke-width="1"`,
    ) +
    rect(33, 33, 690, 990, "#0b1210", 'rx="8"') +
    rect(40, s - 3, 676, 1009 - s, c.ink) +
    `<path d="M64 ${s + 48}H659l31 30V1006H64Z" fill="${"#14101b"}"/>` +
    path(`M70 ${s + 88}H671`, c.edge, 1);
  let overlay =
    `<path d="M40 ${s - 3}h107l-24 23H40ZM716 ${s - 3}h-99l-22 23h121Z" fill="url(#${prefix}-prep-copper)"/>` +
    path(`M146 ${s + 10}H365l13-10h189`, c.light, 3) +
    `<path d="M42 38H615l-19 24v43H63l-21-19Z" fill="${c.dark}" stroke="${c.light}" stroke-width="3"/>` +
    path("M62 112H583l12-10", "#d5a878", 3);
  overlay +=
    `<g data-prep-appliance="contact-bridge">` +
    `<path d="M40 ${s - 3}h118l-16 12h146l12-9h150l15 9h131l14-12h106v27h-86l-16 10H469l-15-8H304l-14 8H134l-17-10H40Z" fill="url(#${prefix}-prep-copper)" stroke="#9b7557" stroke-width="2"/>` +
    `<path d="M298 ${s + 1}h152l14 8v20l-14 8H298l-14-8V${s + 9}Z" fill="${c.mid}" stroke="#ddbc8b" stroke-width="2"/>` +
    rect(
      319,
      s + 7,
      111,
      21,
      c.dark,
      `rx="3" stroke="${c.edge}" stroke-width="1.5"`,
    ) +
    path(`M165 ${s + 16}h94m220 0h94`, "#e5bf8b", 2.5);
  for (let i = 0; i < 4; i++)
    overlay += rect(
      334 + i * 24,
      s + 10,
      9,
      14,
      i === 0 ? c.light : i === 3 ? "#7faab5" : "#e1ba7c",
      'rx="1"',
    );
  for (const x of [54, 701])
    overlay +=
      circle(x, s + 10, 7, "#483729", 'stroke="#d9b786" stroke-width="2"') +
      path(`M${x - 3} ${s + 13}l6-6`, "#e1c89d", 1.5);
  overlay += `</g>`;
  overlay +=
    `<g data-prep-appliance="left-cable-bank">` +
    path(`M46 ${s + 42}v106l12 21v93l-14 29v132`, "#080f0e", 18) +
    path(`M42 ${s + 42}v105l11 21v94l-13 30v135`, "#aa8bb6", 4) +
    path(`M49 ${s + 42}v104l11 20v98l-13 31v133`, "#c89a66", 4) +
    path(`M55 ${s + 42}v102l10 20v102l-12 30v135`, "#739fa7", 3) +
    `<path d="M34 970h28v51H35l-7-8v-35Z" fill="url(#${prefix}-prep-copper)" stroke="#94704f" stroke-width="1.5"/>` +
    rect(36, 979, 20, 25, c.dark, 'rx="3" stroke="#c5ab7c" stroke-width="1"');
  for (const y of [713, 858])
    overlay +=
      rect(
        33,
        y,
        32,
        12,
        "#30423b",
        'rx="2" stroke="#b3ae87" stroke-width="2"',
      ) + path(`M38 ${y + 4}h22`, "#ddc399", 1);
  for (const y of [984, 992, 1000])
    overlay += path(`M39 ${y}h13`, c.light, 2.5);
  overlay += `</g>`;
  for (let i = 0; i < 4; i++) {
    const x = 686 + i * 7;
    overlay += path(
      `M${x} ${s + 47 + i * 16}v${78 + i * 19}l${i % 2 ? -13 : 7} 26v${127 - i * 9}l${i % 2 ? 11 : -9} 24v${108 - i * 12}`,
      i === 1 ? "#c99965" : i === 2 ? "#77a4a8" : c.edge,
      2.7,
    );
  }
  overlay += `<g data-prep-appliance="contact-cassette"><path d="M632 983h85v38H605v-13Z" fill="url(#${prefix}-prep-copper)" stroke="#ddba85" stroke-width="2"/><path d="M639 990h70v23h-87v-8Z" fill="${c.dark}" stroke="#604b3d" stroke-width="2"/>`;
  for (let i = 0; i < 4; i++)
    overlay += rect(
      646 + i * 15,
      994,
      7,
      13,
      i === 0 ? c.light : i === 3 ? "#8fbdc4" : "#ddb577",
      'rx="1"',
    );
  overlay += circle(710, 1016, 2.5, "#f2dca6") + `</g>`;
  return { definitions, base, overlay };
}

function resourceLayers(id, g, p) {
  const s = g.art.y + g.art.h,
    prefix = `${id}-runner`;
  const c = {
    shell: "#43583a",
    edge: "#859a64",
    mid: "#6f8053",
    bright: "#c1ce9b",
    paper: "#182214",
    type: "#3b4d2e",
  };
  const definitions = `<linearGradient id="${prefix}-resource-shell" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="${c.mid}"/><stop offset=".25" stop-color="${c.shell}"/><stop offset=".6" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.shell}"/></linearGradient><linearGradient id="${prefix}-resource-coupler" x1="0" y1="0" x2="1" y2=".6"><stop stop-color="#645c3d"/><stop offset=".4" stop-color="#d4c398"/><stop offset=".7" stop-color="#8d8056"/><stop offset="1" stop-color="#c6b583"/></linearGradient><pattern id="${prefix}-resource-weave" width="19" height="23" patternUnits="userSpaceOnUse"><path d="M0 5l19 8M-5 16l24 8M5 0l-2 23M15 0l2 23" stroke="${c.bright}" fill="none" opacity=".14" stroke-width="1.5"/></pattern>`;
  const base =
    rect(
      6,
      6,
      744,
      1044,
      `url(#${prefix}-resource-shell)`,
      `rx="31" stroke="${c.edge}" stroke-width="4"`,
    ) +
    rect(
      13,
      13,
      730,
      1030,
      `url(#${prefix}-resource-weave)`,
      `rx="25" stroke="${c.bright}" stroke-width="1"`,
    ) +
    rect(33, 33, 690, 990, "#0d180f", 'rx="13"') +
    rect(40, s - 3, 676, 1011 - s, `url(#${prefix}-resource-shell)`) +
    rect(40, s - 3, 676, 1011 - s, `url(#${prefix}-resource-weave)`) +
    `<path d="M91 ${s + 41}H660q33 0 33 33V967q0 32-33 32H91q-27 0-27-32V${s + 72}q0-31 27-31Z" fill="${c.paper}" stroke="${c.edge}" stroke-width="2"/>` +
    rect(69, s + 45, 617, 42, c.type, 'rx="15"');
  let overlay =
    `<path d="M42 38H613l-19 21v49H61q-19 0-19-19Z" fill="${c.paper}" stroke="${c.bright}" stroke-width="3"/>` +
    path("M71 1004h607", c.bright, 2);
  overlay +=
    `<g data-resource-appliance="rounded-bridge">` +
    rect(
      40,
      s - 4,
      676,
      35,
      c.mid,
      `rx="14" stroke="${c.bright}" stroke-width="2"`,
    ) +
    path(`M84 ${s + 7}H665M96 ${s + 21}H652`, "#aebb82", 2, 'opacity=".75"');
  for (const x of [145, 362, 611])
    overlay +=
      `<path d="M${x} ${s - 6}h23v34q-11 13-23 0Z" fill="url(#${prefix}-resource-coupler)" stroke="#536044" stroke-width="2"/>` +
      rect(x + 6, s - 1, 11, 22, c.shell, 'rx="5"');
  overlay += `</g><g data-resource-appliance="curved-side-braces">`;
  const left = `M47 ${s + 39}C58 ${s + 89},37 ${s + 127},47 ${s + 177}S36 ${s + 271},47 ${s + 321}S36 951,48 991`;
  overlay +=
    path(left, "#10230e", 15) +
    path(left, "#92a164", 9) +
    path(left, "#cfce98", 2);
  overlay +=
    path(`M706 ${s + 39}v135q0 43-9 68v174`, "#14260f", 16) +
    path(`M706 ${s + 39}v135q0 43-9 68v174`, "#889962", 10) +
    path(`M709 ${s + 39}v135q0 44-9 70v172`, "#c2c69a", 2);
  for (const y of [704, 834, 964])
    overlay +=
      `<path d="M33 ${y}h26q9 0 9 10t-9 10H33Z" fill="url(#${prefix}-resource-coupler)" stroke="#68734d" stroke-width="2"/>` +
      rect(35, y + 5, 23, 10, c.shell, 'rx="5"');
  for (const y of [765, 941])
    overlay +=
      rect(
        696,
        y,
        25,
        20,
        `url(#${prefix}-resource-coupler)`,
        'rx="8" stroke="#65734b" stroke-width="1.5"',
      ) + rect(701, y + 5, 15, 10, c.shell, 'rx="5"');
  overlay += `</g>`;
  return { definitions, base, overlay };
}

function runnerFrameLayers(id, family, g, consoleKind) {
  const profile = RUNNER_FRAME_PROFILES[family];
  if (!profile) throw Error(`Unknown Runner frame family: ${family}`);
  const program = family === "program" || family === "icebreaker";
  const kind = family === "program" ? "program" : consoleKind;
  const variant = program ? CONSOLE_VARIANTS[kind] : null;
  if (program && !variant)
    throw Error(`Missing Runner console profile: ${kind}`);
  const p = variant ? { ...profile, accent: variant.accent } : profile;
  const layers = program
    ? consoleProgramLayers(id, g, p, kind)
    : family === "hardware"
      ? hardwareLayers(id, g, p)
      : family === "resource"
        ? resourceLayers(id, g, p)
        : prepLayers(id, g, p);
  layers.overlay +=
    `<path d="M639 37H716v89l-38 14-39-14Z" fill="${p.paper}" stroke="${p.accent}" stroke-width="3"/>` +
    path("M649 43h56M649 48h56", p.accent, 2, 'opacity=".6"');
  return layers;
}

export function runnerFrameBase(id, family, g, consoleKind) {
  const layers = runnerFrameLayers(id, family, g, consoleKind);
  return `<g id="${id}-frame-base" data-runner-family="${family}"><defs>${layers.definitions}</defs>${layers.base}</g>`;
}

export function runnerFrameOverlay(id, family, g, consoleKind) {
  return `<g id="${id}-frame-overlay" data-runner-family="${family}">${runnerFrameLayers(id, family, g, consoleKind).overlay}</g>`;
}

export function runnerStrengthFieldSvg(strength, locale, consoleKind, id) {
  return consoleFieldSvg(id, consoleKind, strength, locale);
}

export function runnerProgramConsoleSvg(id, locale) {
  return consoleFieldSvg(id, "program", null, locale);
}

export { runnerConsoleKindForCardSpec } from "./runner-program-console.mjs";
