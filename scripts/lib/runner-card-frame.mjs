// Original dark Runner frames, selected on 04 December 2026.
import { xml } from "./card-frame-format.mjs";

export const RUNNER_FRAME_PROFILES = {
  program: {
    label: "Programm", material: "Graphit · digitales Modul",
    accent: "#91b97a", edge: "#687c72", ink: "#dce8cb", paper: "#0e1712",
  },
  icebreaker: {
    label: "Icebreaker", material: "Programmfamilie · Stärkedial",
    accent: "#76c9b2", edge: "#687c72", ink: "#dcece0", paper: "#0d1817",
  },
  hardware: {
    label: "Hardware", material: "Dunkler Stahl · Messingbeschläge",
    accent: "#c6a557", edge: "#86734d", ink: "#efe1c4", paper: "#1a1711",
  },
  resource: {
    label: "Ressource", material: "Oliv · geführte Kabelzüge",
    accent: "#a4b779", edge: "#60704b", ink: "#e0e8c9", paper: "#151a10",
  },
  prep: {
    label: "Prep", material: "Aubergine · kupferne Impulslinien",
    accent: "#b59bc5", edge: "#766483", ink: "#e9dfed", paper: "#1b1421",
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
  return circle(x, y, 16, "#080c0a", 'stroke="#070a08" stroke-width="4"') +
    circle(x, y, 12, bright, 'stroke="#30382d" stroke-width="2"') +
    path(`M${x - 6} ${y + 6}l12-12`, "#20261e", 4);
}

function programLayers(id, g, p, breaker) {
  const s = g.art.y + g.art.h;
  const prefix = `${id}-runner`;
  const base =
    rect(6, 6, 744, 1044, "#15201c", `rx="29" stroke="${p.edge}" stroke-width="4"`) +
    `<path d="M22 56l32-34h637l43 35v941l-30 36H55l-33-36Z" fill="#293630" stroke="#45584d" stroke-width="2"/>` +
    rect(34, 34, 688, 988, "#080e0b", 'rx="8"') +
    rect(40, s - 3, 676, 1009 - s, `url(#${prefix}-graphite)`) +
    `<path d="M72 ${s + 43}H681l18 22V977l-19 19H74l-16-18V${s + 61}Z" fill="${p.paper}" stroke="#4b6252" stroke-width="2"/>` +
    rect(66, s + 46, 624, 41, "#263b2b", 'opacity=".72"') +
    path(`M70 ${s + 88}H686`, p.accent, 1, 'opacity=".55"');
  let overlay =
    `<path d="M38 ${s - 4}H718v33H451l-19-13H304l-18 17H38Z" fill="url(#${prefix}-graphite)" stroke="#708376" stroke-width="3"/>` +
    path(`M81 ${s + 9}H284l18-13h132l18 13h213`, "#a4b5a5", 2) +
    circle(54, s + 18, 22, "#101c16", 'stroke="#849585" stroke-width="4"') +
    circle(54, s + 18, 9, p.accent, 'stroke="#263b24" stroke-width="3"') +
    path(`M706 ${s + 42}v83h-10v67h10v81h-10v83`, p.accent, 3, 'opacity=".7"') +
    `<path d="M42 38H615l-20 22v49H42Z" fill="#0c1511" stroke="${p.accent}" stroke-width="3"/>` +
    path("M46 114H583l18-16", "#415d43", 3);
  for (let i = 0; i < 6; i++) {
    overlay += rect(644 + i * 11, s + 6, 6, 10 + (i % 3) * 5, p.accent, 'opacity=".72"');
  }
  overlay += path("M43 973v28h104M603 1001h110v-62", "#506c55", 5);
  if (breaker) overlay += path("M572 992h-14v-36l18-18v-51h82", p.accent, 3, 'opacity=".6"');
  return {
    base, overlay,
    definitions: `<linearGradient id="${prefix}-graphite" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#75877c"/><stop offset=".22" stop-color="#26392e"/><stop offset=".57" stop-color="#52675a"/><stop offset="1" stop-color="#1b2b22"/></linearGradient>`,
  };
}

function hardwareLayers(id, g, p) {
  const s = g.art.y + g.art.h;
  const prefix = `${id}-runner`;
  const definitions =
    `<linearGradient id="${prefix}-steel" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#6c6d62"/><stop offset=".18" stop-color="#242924"/><stop offset=".5" stop-color="#575c50"/><stop offset=".72" stop-color="#1e2520"/><stop offset="1" stop-color="#777a66"/></linearGradient>` +
    `<linearGradient id="${prefix}-brass" x1="0" y1="0" x2="1" y2=".4"><stop stop-color="#51452d"/><stop offset=".34" stop-color="#b39859"/><stop offset=".62" stop-color="#6c5831"/><stop offset="1" stop-color="#c0a365"/></linearGradient>` +
    `<pattern id="${prefix}-brushed" width="84" height="9" patternUnits="userSpaceOnUse"><path d="M0 2H84M16 7H65" stroke="#ded5b3" opacity=".1"/><path d="M0 5H49" stroke="#050b07" opacity=".3"/></pattern>`;
  const base =
    rect(6, 6, 744, 1044, `url(#${prefix}-steel)`, 'rx="29" stroke="#554c35" stroke-width="4"') +
    rect(14, 14, 728, 1028, `url(#${prefix}-brushed)`, 'rx="23" stroke="#a39467" stroke-width="1"') +
    rect(32, 32, 692, 992, "#0b100c", 'rx="8"') +
    rect(40, s - 2, 676, 1008 - s, `url(#${prefix}-steel)`) +
    rect(40, s - 2, 676, 1008 - s, `url(#${prefix}-brushed)`) +
    `<path d="M72 ${s + 46}H680l12 15V982l-14 17H72l-12-17V${s + 61}Z" fill="${p.paper}" stroke="#8e7543" stroke-width="2"/>` +
    rect(66, s + 49, 620, 38, "#423722") +
    path(`M73 ${s + 88}H679`, p.accent, 2);
  let overlay =
    `<path d="M40 ${s - 5}H715v39H525l-16-14H230l-19 14H40Z" fill="url(#${prefix}-brass)" stroke="#171e16" stroke-width="4"/>` +
    path(`M82 ${s + 3}H665M82 ${s + 12}H227l13-10h254l13 10h155`, "#d2ba77", 2) +
    `<path d="M40 38H615v58l-18 18H40Z" fill="#181b13" stroke="#b59d64" stroke-width="3"/>` +
    rect(42, 42, 7, 67, "#8b7041") +
    screw(52, s + 20, true) + screw(701, s + 20, true) + screw(52, 985, true) + screw(701, 985, true);
  for (let i = 0; i < 6; i++) {
    const y = 728 + i * 38;
    overlay += rect(39, y, 16, 10, "#080d08", 'rx="2" stroke="#6e704c" stroke-width="1"');
    overlay += `<path d="M695 ${y + 10}l21-20v17l-21 20Z" fill="#c5ac59"/>`;
  }
  overlay += path("M65 997H584l20-13h76", "#8f7e4c", 4);
  return { definitions, base, overlay };
}

function resourceLayers(id, g, p) {
  const s = g.art.y + g.art.h;
  const prefix = `${id}-runner`;
  const definitions = `<pattern id="${prefix}-fibre" width="29" height="41" patternUnits="userSpaceOnUse"><path d="M0 3l29 13M-7 21l36 14M5 0l-3 41M20 0l4 41" fill="none" stroke="#78905b" stroke-width="1.6" opacity=".2"/></pattern>`;
  const base =
    rect(6, 6, 744, 1044, "#27321f", `rx="29" stroke="${p.edge}" stroke-width="4"`) +
    rect(12, 12, 732, 1032, `url(#${prefix}-fibre)`, 'rx="24"') +
    rect(33, 33, 690, 990, "#080f09", 'rx="11"') +
    rect(40, s - 3, 676, 1011 - s, "#25301a") +
    rect(40, s - 3, 676, 1011 - s, `url(#${prefix}-fibre)`) +
    `<path d="M89 ${s + 41}H660q33 0 33 33V966q0 33-33 33H91q-27 0-27-33V${s + 72}q0-31 25-31Z" fill="${p.paper}" stroke="#53613b" stroke-width="2"/>` +
    rect(69, s + 45, 617, 42, "#303b23", 'rx="15"');
  let overlay =
    `<path d="M40 ${s - 3}H716v23q-19 13-38 0H82q-23 13-42 0Z" fill="#4d5b35" stroke="#758452" stroke-width="2"/>` +
    path(`M53 ${s + 30}C88 ${s + 70},23 ${s + 113},53 ${s + 158}S26 ${s + 249},51 ${s + 300}S34 946,57 991`, "#081307", 17) +
    path(`M53 ${s + 30}C88 ${s + 70},23 ${s + 113},53 ${s + 158}S26 ${s + 249},51 ${s + 300}S34 946,57 991`, "#849764", 9) +
    path(`M53 ${s + 30}C88 ${s + 70},23 ${s + 113},53 ${s + 158}S26 ${s + 249},51 ${s + 300}S34 946,57 991`, "#bbc18a", 2) +
    path(`M706 ${s + 25}v155c0 44-18 49-18 86v160`, "#080f07", 15) +
    path(`M706 ${s + 25}v155c0 44-18 49-18 86v160`, "#7d8f52", 7) +
    `<path d="M42 38H613l-19 21v49H61q-19 0-19-19Z" fill="#121e0e" stroke="#a0af72" stroke-width="3"/>`;
  for (const x of [115, 602]) {
    overlay += rect(x, s - 3, 13, 30, "#b2b58a", 'rx="3" stroke="#2e3b20" stroke-width="3"');
  }
  overlay += path("M71 1004h607", "#80945b", 3);
  return { definitions, base, overlay };
}

function prepLayers(id, g, p) {
  const s = g.art.y + g.art.h;
  const prefix = `${id}-runner`;
  const definitions = `<linearGradient id="${prefix}-shell" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#352a3f"/><stop offset=".5" stop-color="#13101c"/><stop offset="1" stop-color="#51405d"/></linearGradient>`;
  const base =
    rect(6, 6, 744, 1044, `url(#${prefix}-shell)`, `rx="29" stroke="${p.edge}" stroke-width="4"`) +
    rect(18, 18, 720, 1020, "none", 'rx="19" stroke="#8d749f" stroke-width="1"') +
    rect(33, 33, 690, 990, "#0b0810", 'rx="8"') +
    rect(40, s - 3, 676, 1009 - s, p.paper) +
    `<path d="M64 ${s + 48}H659l31 30V1006H64Z" fill="#14101b"/>` +
    path(`M70 ${s + 88}H671`, "#655274", 1);
  let overlay =
    `<path d="M40 ${s - 3}h107l-24 23H40ZM716 ${s - 3}h-99l-22 23h121Z" fill="#8b593b"/>` +
    path(`M146 ${s + 10}H365l13-10h189`, "#a58db9", 3) +
    path(`M51 ${s + 37}v384l16 16v30`, "#745b83", 3) +
    `<path d="M42 38H615l-19 24v43H63l-21-19Z" fill="#17101f" stroke="#b5a0c4" stroke-width="3"/>` +
    path("M62 112H583l12-10", "#b58657", 3);
  for (let i = 0; i < 4; i++) {
    const x = 686 + i * 7;
    overlay += path(`M${x} ${s + 47 + i * 16}v${78 + i * 19}l${i % 2 ? -13 : 7} 26v${127 - i * 9}l${i % 2 ? 11 : -9} 24v${108 - i * 12}`, i % 2 ? "#ae794e" : "#716087", 2.5);
  }
  for (let i = 0; i < 3; i++) {
    overlay += `<path d="M${571 + i * 29} 998l17-16h15l-17 16Z" fill="#ae794e"/>`;
  }
  return { definitions, base, overlay };
}

function runnerFrameLayers(id, family, g) {
  const p = RUNNER_FRAME_PROFILES[family];
  if (!p) throw Error(`Unknown Runner frame family: ${family}`);
  const layers = family === "program" || family === "icebreaker"
    ? programLayers(id, g, p, family === "icebreaker")
    : family === "hardware" ? hardwareLayers(id, g, p)
    : family === "resource" ? resourceLayers(id, g, p)
    : prepLayers(id, g, p);
  layers.overlay += `<path d="M639 37H716v89l-38 14-39-14Z" fill="${p.paper}" stroke="${p.accent}" stroke-width="3"/>` +
    path("M649 43h56M649 48h56", p.accent, 2, 'opacity=".6"');
  return layers;
}

export function runnerFrameBase(id, family, g) {
  const layers = runnerFrameLayers(id, family, g);
  return `<g id="${id}-frame-base" data-runner-family="${family}"><defs>${layers.definitions}</defs>${layers.base}</g>`;
}

export function runnerFrameOverlay(id, family, g) {
  return `<g id="${id}-frame-overlay" data-runner-family="${family}">${runnerFrameLayers(id, family, g).overlay}</g>`;
}

export function runnerStrengthFieldSvg(strength, locale = "en") {
  const label = { de: "STÄRKE", en: "STRENGTH", fr: "FORCE" }[locale];
  if (!label) throw Error(`Unsupported Runner strength locale: ${locale}`);
  const p = RUNNER_FRAME_PROFILES.icebreaker;
  return circle(654, 946, 54, "#0a1413", `stroke="${p.accent}" stroke-width="4"`) +
      circle(654, 946, 43, "#172f2a", 'stroke="#49695e" stroke-width="2"') +
      path("M625 917h17v-14M680 921h-15v-16M681 972h-17v17M626 971h17v17", p.accent, 3) +
      `<text x="654" y="934" text-anchor="middle" fill="#c5ddca" font-family="Arial" font-weight="700" font-size="13">${label}</text>` +
      `<text x="654" y="975" text-anchor="middle" fill="#f0f3dd" font-family="Impact,Arial Narrow,Arial" font-size="49">${xml(strength)}</text>`;
}
