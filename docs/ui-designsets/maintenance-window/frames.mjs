// Own vector card frames. No imported card imagery or official frame assets.
import {
  frameRuleSymbolSvg,
  trashSymbolSvg,
} from "../../../scripts/lib/card-rule-symbols.mjs";
import { WIDTH, HEIGHT, xml, flavorTextSvg } from "../../../scripts/lib/card-frame-format.mjs";
import { iceStrengthFieldSvg } from "../../../scripts/lib/ice-strength-field.mjs";
import { SENTRY_GEOMETRY, sentryCardSvg } from "../../../scripts/lib/sentry-card-renderer.mjs";
import { nodeFrameBase, nodeFrameOverlay } from "../../../scripts/lib/node-card-frame.mjs";
import { operationFrameBase, operationFrameOverlay } from "../../../scripts/lib/operation-card-frame.mjs";
import { RUNNER_FRAME_PROFILES, runnerFrameBase, runnerFrameOverlay, runnerStrengthFieldSvg, runnerProgramConsoleSvg } from "../../../scripts/lib/runner-card-frame.mjs";

export { WIDTH, HEIGHT, xml };
export const FAMILIES = [
  "agenda", "ice", "node", "upgrade", "operation",
  "program", "icebreaker", "hardware", "resource", "prep",
];

const PALETTES = {
  agenda: { accent: "#205bb8", light: "#f0f3e6", ink: "#172a32", metal: "#718eb6" },
  ice: { accent: "#8ac9e0", light: "#add3e6", ink: "#102c3e", metal: "#4d91b5" },
  node: { accent: "#7cb242", light: "#e8efb9", ink: "#1c3021", metal: "#7e9b51" },
  upgrade: { accent: "#c4cdd4", light: "#e3e8ec", ink: "#20272d", metal: "#8998a5" },
  operation: { accent: "#a35d33", light: "#f1e5c8", ink: "#2a180e", metal: "#a85c2b" },
  ...Object.fromEntries(Object.entries(RUNNER_FRAME_PROFILES).map(([family, p]) =>
    [family, { accent: p.accent, light: p.paper, ink: p.ink, metal: p.edge }],
  )),
};

export function geometry(family, iceKind = "wall", { rulesInset: requestedRulesInset } = {}) {
  if (!PALETTES[family]) throw new Error(`Unknown frame family: ${family}`);
  if (family === "ice" && !["wall", "code_gate", "sentry"].includes(iceKind)) throw new Error(`Unknown ICE frame subtype: ${iceKind}`);
  if (family === "ice" && iceKind === "sentry") return structuredClone(SENTRY_GEOMETRY);
  if (family === "ice")
    return {
      art: { x: 366, y: 42, w: 350, h: 964 },
      title: { x: 54, y: 98, width: 514, max: 57, min: 38 },
      type: { x: 66, y: 198, width: 280, max: 34, fontFamily: '"Times New Roman",serif', letterSpacing: -0.3 },
      rules: {
        x: 65,
        y: 244,
        width: 281,
        bottom: 746,
        max: 36,
        min: 28,
        fontFamily: '"Arial Narrow",Arial,sans-serif',
        lineHeight: 1.15,
        paragraphGap: 0.3,
        color: PALETTES.ice.ink,
        exclusions: [],
      },
    };
  const agenda = family === "agenda";
  const operation = family === "operation";
  const upgrade = family === "upgrade";
  const node = family === "node";
  // Standard picture window; insets are explicit frame studies, never automatic text fitting.
  const rulesInset = requestedRulesInset ?? 0;
  return {
    art: { x: 40, y: 42, w: 676, h: 528 - rulesInset },
    title: { x: 54, y: 98, width: 514, max: 57, min: 38 },
    type: { x: operation ? 104 : agenda ? 103 : upgrade ? 116 : node ? 94 : 70, y: operation ? 669 - rulesInset : agenda ? 660 - rulesInset : upgrade ? 659 - rulesInset : 645 - rulesInset, width: operation ? 548 : agenda ? 568 : upgrade ? 524 : node ? 580 : 610, max: upgrade ? 44 : 33, fontFamily: "Arial,sans-serif", letterSpacing: 0 },
    rules: {
      x: operation ? 104 : agenda ? 103 : upgrade ? 116 : node ? 96 : 72,
      y: operation ? 717 - rulesInset : agenda ? 708 - rulesInset : upgrade ? 720 - rulesInset : 694 - rulesInset,
      width: operation ? 548 : agenda ? 563 : upgrade ? 524 : node ? 580 : 606,
      bottom: operation ? 957 : 977,
      exclusions: ["agenda", "program", "icebreaker"].includes(family)
        ? [{ shape: "circle", cx: 654, cy: 946, radius: 53, padding: 10 }]
        : ["node", "upgrade"].includes(family)
          ? [
              {
                shape: "rectangle",
                left: upgrade ? 607 : 628,
                top: 916,
                right: 708,
                bottom: 1006,
              },
            ]
          : [],
      max: 36,
      min: 28,
      fontFamily: "Arial,sans-serif",
      lineHeight: family === "prep" ? 1.2 : 1.23,
      paragraphGap: 0.46,
      color: PALETTES[family].ink,
    },
  };
}

export function normalCardGeometry(cardDefinitionId, family, iceKind = "wall", locale) {
  // Normal cards retain their type's standard picture and text windows.
  // Longer rules need editing in the canonical CardSpec, never a larger box.
  const result = geometry(family, iceKind);
  // Voicemail carries three printed subtypes in the narrow wall strip.
  if (cardDefinitionId === 1024 && locale === "de") {
    if (family !== "ice" || iceKind !== "wall") throw Error("Voicemail requires the wall frame.");
    result.type.fontFamily = '"Arial Narrow",Arial,sans-serif';
  }
  // The Sysop's four clauses use the compact rule type, in the standard window.
  if (cardDefinitionId === 1016) {
    if (family !== "upgrade") throw new Error("lady@butterfield.bm requires the Upgrade frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      min: 30.5,
    });
  }
  // Prototype Works retains its complete approved text and standard windows.
  if (cardDefinitionId === 721) {
    if (family !== "node") throw new Error("Prototype Works requires the Node frame.");
    result.rules.fontFamily = '"Arial Narrow",Arial,sans-serif';
  }
  // Direction-Finding Hub retains its approved text at a readable size.
  if (cardDefinitionId === 726) {
    if (family !== "node") throw new Error("Direction-Finding Hub requires the Node frame.");
    result.rules.fontFamily = '"Arial Narrow",Arial,sans-serif';
  }
  // Recovery Thread retains its complete approved text and standard windows.
  if (cardDefinitionId === 1221) {
    if (family !== "program") throw new Error("Recovery Thread requires the Program frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Rule tokens render at 92% of nominal size; retain at least 28px.
      min: 30.5,
    });
  }
  // Service Bay retains every approved clause in the standard Upgrade window.
  if (cardDefinitionId === 1229) {
    if (family !== "upgrade") throw new Error("Service Bay requires the Upgrade frame.");
    Object.assign(result.rules, {
      fontFamily: '"Tw Cen MT Condensed",Arial,sans-serif',
      lineHeight: locale === "en" ? 1 : 0.9,
      // Keep symbols at the full rule size, including the 28px minimum.
      symbolScale: 1,
    });
  }
  // Replacement by Parts List retains all approved clauses in the standard window.
  if (cardDefinitionId === 1230) {
    if (family !== "operation") throw new Error("Replacement by Parts List requires the Operation frame.");
    Object.assign(result.rules, {
      fontFamily: '"Tw Cen MT Condensed",Arial,sans-serif',
      lineHeight: 0.865,
      // Preserve 28px even for symbols scaled to 92% of nominal size.
      min: 30.5,
    });
  }
  // K-2 Socket Adapter retains every approved clause in the standard hardware window.
  if (cardDefinitionId === 1231) {
    if (family !== "hardware") throw new Error("K-2 Socket Adapter requires the Hardware frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Preserve 28px even for symbols scaled to 92% of nominal size.
      min: 30.5,
    });
  }
  // Pulse L-2 retains its complete approved text in the standard hardware window.
  if (cardDefinitionId === 1232) {
    if (family !== "hardware") throw new Error("Pulse L-2 Logic Analyzer requires the Hardware frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Preserve 28px even for symbols scaled to 92% of nominal size.
      min: 30.5,
    });
  }
  // One at a Time retains every approved clause in the standard Upgrade window.
  if (cardDefinitionId === 1234) {
    if (family !== "upgrade") throw new Error("One at a Time requires the Upgrade frame.");
    Object.assign(result.rules, {
      fontFamily: '"Arial Narrow",Arial,sans-serif',
      // Keep the self-trash symbol at the full readable rule size.
      symbolScale: 1,
    });
  }
  // Uncalibrated Test Adapter keeps its zero-credit symbol at the full rule size.
  if (cardDefinitionId === 1237) {
    if (family !== "hardware") throw new Error("Uncalibrated Test Adapter requires the Hardware frame.");
    result.rules.symbolScale = 1;
  }
  // Ring Road Grey Market retains all approved clauses in the standard Resource window.
  if (cardDefinitionId === 1238) {
    if (family !== "resource") throw new Error("Ring Road Grey Market requires the Resource frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Keep action and credit symbols at the full readable rule size.
      symbolScale: 1,
    });
  }
  // Workshop Under Track Four retains every approved clause in the standard Resource window.
  if (cardDefinitionId === 1242) {
    if (family !== "resource") throw new Error("Workshop Under Track Four requires the Resource frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Keep action and credit symbols at the full readable rule size.
      symbolScale: 1,
    });
  }
  // Delta Reserve Hall retains every approved clause in the standard Agenda window.
  if (cardDefinitionId === 1243) {
    if (family !== "agenda") throw new Error("Delta Reserve Hall requires the Agenda frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Keep credit symbols at the full readable rule size.
      symbolScale: 1,
    });
  }
  // Prestage Relay retains all approved clauses in the standard Code Gate window.
  if (cardDefinitionId === 1249) {
    if (family !== "ice" || iceKind !== "code_gate") throw new Error("Prestage Relay requires the Code Gate frame.");
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      // Keep credit and subroutine symbols at the full readable rule size.
      symbolScale: 1,
    });
  }
  // Auditor keeps its subroutine symbols at the full readable rule size.
  if (cardDefinitionId === 1250) {
    if (family !== "ice" || iceKind !== "sentry") throw new Error("Auditor requires the Sentry frame.");
    result.rules.symbolScale = 1;
  }
  // Emergency Footbridge keeps both rule symbols at the full readable rule size.
  if (cardDefinitionId === 1251) {
    if (family !== "ice" || iceKind !== "code_gate") throw new Error("Emergency Footbridge requires the Code Gate frame.");
    result.rules.symbolScale = 1;
  }
  // Long clauses in the 166-card expansion keep the standard art window
  // and full-size symbols. Both languages use the same condensed profile.
  if ([626, 650, 671, 672, 674, 695, 696, 1316, 1318].includes(cardDefinitionId)) {
    Object.assign(result.rules, {
      fontFamily: '"Agency FB",Arial,sans-serif',
      lineHeight: 1,
      symbolScale: 1,
    });
  }
  // Keep the three separate end-run lines in Jormungand's narrow wall column.
  if (cardDefinitionId === 1316) {
    Object.assign(result.rules, { paragraphGap: 0.13, lineHeight: 0.97 });
  }
  // Keep the new credit, click and trash symbols at the full rule size.
  if ([652, 660, 675, 681, 699, 1253, 1319, 1320, 1326].includes(cardDefinitionId)) {
    result.rules.symbolScale = 1;
  }
  return result;
}

export function templateCard(family) {
  if (!FAMILIES.includes(family)) throw new Error(`Unknown template: ${family}`);
  return {
    id: `template-${family}`, title: "CARD NAME", family,
    ...(family === "icebreaker" ? { consoleKind: "universal" } : {}),
    ...(family === "ice" ? { iceKind: "wall" } : {}),
    side: ["agenda", "ice", "node", "upgrade", "operation"].includes(family) ? "corp" : "runner",
    cost: "#", costLabel: family === "agenda" ? "ADV" : ["ice", "node", "upgrade"].includes(family) ? "REZ" : "COST",
    typeLabel: family === "icebreaker" ? "Program - Icebreaker - # MU" : family === "program" ? "Program - # MU" : "TYPE LINE",
    strength: ["ice", "icebreaker"].includes(family) ? "#" : null,
    points: family === "agenda" ? "#" : null,
    trash: ["node", "upgrade"].includes(family) ? "#" : null,
    advancement: family === "agenda" ? 4 : null,
    paragraphs: ["RULES TEXT", "EFFECTS AND SUBROUTINES"],
    draft: "0.2",
  };
}

// One contour for the artwork and its contact shadow, including the recesses.
const splitIceEdge = "M368 42" +
  "V246Q368 250 364 252L361 254Q357 256 357 260V328Q357 332 361 334L364 336Q368 338 368 342" +
  "V484Q368 489 364 491L360 493Q356 495 356 500V570Q356 575 360 577L364 579Q368 581 368 586" +
  "V716Q368 721 364 723L360 725Q356 727 356 732V810Q356 815 360 817L364 819Q368 821 368 826V1006";

function definitions(id, p, g, splitIce) {
  const darkRules = ["program", "icebreaker", "hardware", "resource", "prep"].includes(p.family);
  const operation = p.family === "operation";
  const agenda = p.family === "agenda";
  const upgrade = p.family === "upgrade";
  const paperEnd = darkRules ? "#26392a" : operation ? "#dbc492" : agenda ? "#dbe7e8" : p.metal;
  const metal = p.family === "ice" ? ["#c1d9e3", "#456d83", "#b0cbd9", "#23475f", "#97bbce"] : ["#c0c7b8", "#53665b", "#aeb8a3", "#3d5046", "#9daa94"];
  return `<defs>
    <linearGradient id="${id}-metal" x1="0" x2="1" y1="0" y2="0.8"><stop stop-color="${metal[0]}"/><stop offset=".24" stop-color="${metal[1]}"/><stop offset=".48" stop-color="${metal[2]}"/><stop offset=".76" stop-color="${metal[3]}"/><stop offset="1" stop-color="${metal[4]}"/></linearGradient>
    ${upgrade ? `<linearGradient id="${id}-silver" x1="0" y1="0" x2="1" y2=".25"><stop stop-color="#8c9ba7"/><stop offset=".18" stop-color="#dce4ea"/><stop offset=".37" stop-color="#a9b6c0"/><stop offset=".57" stop-color="#e4ebf0"/><stop offset=".8" stop-color="#8a99a5"/><stop offset="1" stop-color="#c1ccd4"/></linearGradient>
    <linearGradient id="${id}-silver-bevel" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#f0f4f7"/><stop offset=".3" stop-color="#aab7c1"/><stop offset=".7" stop-color="#d3dde4"/><stop offset="1" stop-color="#70818e"/></linearGradient>
    <pattern id="${id}-brushed" width="96" height="8" patternUnits="userSpaceOnUse"><path d="M0 1H96M12 5H81" stroke="#fff" stroke-width=".7" opacity=".19"/><path d="M0 3H74M23 7H96" stroke="#26343f" stroke-width=".6" opacity=".16"/></pattern>
    <filter id="${id}-silver-bin"><feColorMatrix type="saturate" values="0"/></filter>` : ""}
    <linearGradient id="${id}-plate" x2="0.2" y2="1"><stop stop-color="${p.accent}"/><stop offset=".5" stop-color="${p.metal}"/><stop offset="1" stop-color="#23372c"/></linearGradient>
    <linearGradient id="${id}-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.light}"/><stop offset=".5" stop-color="${p.light}"/><stop offset="1" stop-color="${paperEnd}" stop-opacity="${darkRules || operation || agenda || p.family === 'ice' ? '1' : '.45'}"/></linearGradient>
    ${p.family === "ice" ? `<pattern id="${id}-ice-pixels" width="83" height="97" patternUnits="userSpaceOnUse">
      <path d="M0 19H31V0M42 0V52H83M0 74H54V97" fill="none" stroke="#86bcd5" stroke-width="2" opacity=".5"/>
      <path d="M8 7H24V31H8ZM45 58H71V85H45Z" fill="#d3eaf5" opacity=".3"/>
      <path d="M30 36H53V48H30ZM2 81H24V94H2Z" fill="#fff" opacity=".22"/>
    </pattern>
    <linearGradient id="${id}-lower-shade" x1="0" y1="748" x2="0" y2="1006" gradientUnits="userSpaceOnUse"><stop stop-color="#102d44" stop-opacity="0"/><stop offset=".12" stop-color="#102d44" stop-opacity=".04"/><stop offset=".35" stop-color="#102d44" stop-opacity=".68"/><stop offset=".58" stop-color="#102d44"/></linearGradient>
    <linearGradient id="${id}-lower-detail" x1="0" y1="780" x2="0" y2="890" gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <mask id="${id}-lower-blend" maskUnits="userSpaceOnUse" x="40" y="748" width="330" height="258"><rect x="40" y="748" width="330" height="258" fill="url(#${id}-lower-detail)"/></mask>` : ""}
    <linearGradient id="${id}-art" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#071b24"/><stop offset=".55" stop-color="#183b3a"/><stop offset="1" stop-color="#051416"/></linearGradient>
    <radialGradient id="${id}-glow"><stop stop-color="#d0f7bd" stop-opacity=".85"/><stop offset=".25" stop-color="#8bc4af" stop-opacity=".25"/><stop offset="1" stop-color="#83d2bb" stop-opacity="0"/></radialGradient>
    <pattern id="${id}-mesh" width="23" height="23" patternUnits="userSpaceOnUse"><path d="M23 0H0V23" fill="none" stroke="#e1f9cd" stroke-width=".65" opacity=".14"/></pattern>
    ${p.family === "agenda" ? `<pattern id="${id}-agenda-blue" width="32" height="32" patternUnits="userSpaceOnUse">
      <rect width="32" height="32" fill="#205bb8"/>
      <path d="M-8 8L8-8M0 32L32 0M24 40L40 24" stroke="#3976ce" stroke-width="3"/>
      <path d="M0 16H16V32M16 0V16H32" fill="none" stroke="#16458c" stroke-width="1.2" opacity=".65"/>
    </pattern>` : ""}
    <filter id="${id}-grain"><feTurbulence type="fractalNoise" baseFrequency=".42" numOctaves="2" seed="29"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".13"/></feComponentTransfer><feBlend in="SourceGraphic" mode="soft-light"/></filter>
    <clipPath id="${id}-outer"><rect x="32" y="32" width="692" height="992" rx="10"/></clipPath>
    ${splitIce ? `<clipPath id="${id}-artclip"><path d="${splitIceEdge}H708A8 8 0 0 0 716 998V50A8 8 0 0 0 708 42Z"/></clipPath>
    <filter id="${id}-ice-shadow" filterUnits="userSpaceOnUse" x="316" y="42" width="92" height="964" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="7"/></filter>`
      : `<clipPath id="${id}-artclip"><rect x="${g.art.x}" y="${g.art.y}" width="${g.art.w}" height="${g.art.h}" rx="8"/></clipPath>`}
  </defs>`;
}

function rect(x, y, w, h, fill, extra = "") {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
}
function path(d, stroke, width = 2, extra = "") {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
}
function circle(x, y, r, fill, extra = "") {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
}

function bolts(seam) {
  return [[54, seam], [702, seam], [54, 1002], [702, 1002]].map(([x, y]) =>
    circle(x, y, 12, "#839382", 'stroke="#1d3027" stroke-width="3"') +
    path(`M${x-6} ${y+5}l12 -10`, "#34483d", 3),
  ).join("");
}

function codeGateLock(id) {
  // The trace fan follows the strength dial, leaving its face unobstructed.
  const traces = [
    "M54 891V871L74 851H137L162 876H204",
    "M65 891V878L82 861H132L157 886H205",
    "M83 896V877H128L151 900H202",
    "M163 915H204M170 927H205M170 940H205",
    "M165 971H188L211 948M150 992H190L216 966",
    "M182 865V843L199 826H266L290 850H330",
    "M313 879L336 856V831M314 893H335L350 878V844",
    "M317 914H351M314 934H336L349 947V979",
    "M307 951L333 977V993M285 974L305 994H316",
  ];
  const contacts = [[54,891],[65,891],[330,850],[336,831],[350,844],[351,914],
    [349,979],[333,993],[316,994]];
  return `<g data-code-gate-lock="">
    <defs>
      <linearGradient id="${id}-gate-steel" x2=".35" y2="1">
        <stop stop-color="#d5edf0"/><stop offset=".27" stop-color="#538ba4"/>
        <stop offset=".58" stop-color="#254863"/><stop offset=".82" stop-color="#82b5c8"/><stop offset="1" stop-color="#41667e"/>
      </linearGradient>
      <radialGradient id="${id}-gate-core" cx=".35" cy=".24" r=".75">
        <stop stop-color="#2a627a"/><stop offset="1" stop-color="#071e30"/>
      </radialGradient>
    </defs>
    ${path(traces.join(""), "#6da8bc", 2.5)}
    ${contacts.map(([x,y]) => circle(x,y,4,"#0d2b40",'stroke="#a4d5dc" stroke-width="2"')).join("")}
    <g transform="translate(257 917)">
      <path d="M0 -79L67 -40V40L0 79L-67 40V-40Z" fill="#071c2b" stroke="#041928" stroke-width="6"/>
      <path d="M0 -79L67 -40V40L0 79L-67 40V-40Z" fill="url(#${id}-gate-steel)" stroke="#aacfd9" stroke-width="2"/>
      <path d="M0 -70L59 -35V35L0 70L-59 35V-35Z" fill="#103348" stroke="#123045" stroke-width="3"/>
      ${Array.from({length:6}, (_,i) => `<g transform="rotate(${i*60})">
        <path d="M-21 -54L0 -66L21 -54" stroke="#84bfd1" stroke-width="2" fill="none"/>
        <circle cy="-61" r="3" fill="#092133" stroke="#ccdfde"/>
      </g>`).join("")}
      ${circle(0,0,53,"#071d30",'stroke="#467b94" stroke-width="2"')}
      ${circle(0,0,47,"none",'stroke="#82c7d4" stroke-width="6" stroke-dasharray="3 5.2"')}
      ${circle(0,0,39,"url(#"+id+"-gate-core)",'stroke="#658fa2" stroke-width="3"')}
      ${circle(0,0,39,"none",'stroke="#c8f2ed" stroke-width="3" stroke-dasharray="47 75.52" transform="rotate(-73)"')}
      <path d="M-6 2A13 13 0 1 1 6 2L11 23H-11Z" fill="#061522" stroke="#9cd8df" stroke-width="3"/>
    </g>
  </g>`;
}

function iceLowerPanel(card, id) {
  const blend = ["wall", "code_gate"].includes(card.iceKind);
  const background = blend
    ? rect(40, 748, 330, 258, `url(#${id}-lower-shade)`)
    : rect(40, 790, 330, 216, "#102d44") + path("M40 790H370M40 796H370", "#79b9d6", 2);
  let out = "";
  if (card.iceKind === "wall") {
    for (let row = 0; row < 4; row++) {
      const y = 808 + row * 46;
      out += `<path d="M49 ${y}H351v32H67l-18-12Z" fill="${row % 2 ? '#284d67' : '#1c3e58'}" stroke="#6897b2" stroke-width="2"/>`;
      out += path(`M54 ${y+5}H345M83 ${y+26}H346`, "#91c5de", 1.5);
      out += path(`M${row % 2 ? 214 : 272} ${y+1}v30`, "#0a2236", 6);
    }
    out += path("M58 808V994M347 808V994", "#c1d9e4", 5);
  } else if (card.iceKind === "code_gate") {
    for (let col = 0; col < 7; col++) {
      const x = 58 + col * 45;
      out += `<text x="${x}" y="811" transform="rotate(90 ${x} 811)" fill="${col % 2 ? '#9bd8f1' : '#79accd'}" opacity=".64" font-family="Courier New,monospace" font-size="20" letter-spacing="3">${col % 2 ? '01011010' : '10100101'}</text>`;
    }
    out += codeGateLock(id);
  } else if (card.iceKind === "sentry") {
    for (let i=0; i<10; i++) out += path(`M${56+i*26} 999V${816+(i%4)*21}h${32+(i%3)*23}v-18`, "#79abc7", 3, 'opacity=".7"');
  }
  return `<g data-ice-lower-panel="${card.iceKind}">${background}<g${blend ? ` mask="url(#${id}-lower-blend)"` : ""}>${out}</g></g>`;
}

function frameBase(card, id, p) {
  if (Object.hasOwn(RUNNER_FRAME_PROFILES, card.family)) return runnerFrameBase(id, card.family, card.geometry ?? geometry(card.family), card.consoleKind);
  if (card.family === "node") return nodeFrameBase(id, card.geometry ?? geometry("node"));
  if (card.family === "operation") return operationFrameBase(id, card.geometry ?? geometry("operation"));
  if (card.family === "upgrade") {
    const frameGeometry = card.geometry ?? geometry(card.family);
    const inset = 570 - (frameGeometry.art.y + frameGeometry.art.h);
    return `<g id="${id}-frame-base" data-frame-material="brushed-silver">` +
      rect(6, 6, 744, 1044, `url(#${id}-silver)`, 'rx="29" stroke="#6b7c89" stroke-width="4"') +
      rect(6, 6, 744, 1044, `url(#${id}-brushed)`, 'rx="29"') +
      rect(12, 12, 732, 1032, "none", 'rx="24" stroke="#edf3f7" stroke-width="1.5"') +
      rect(32, 32, 692, 992, "#202a32", 'rx="10" stroke="#566773" stroke-width="2"') +
      rect(40, 568 - inset, 676, 438 + inset, `url(#${id}-silver)`) +
      rect(40, 568 - inset, 676, 438 + inset, `url(#${id}-brushed)`) +
      `<path d="M116 ${613 - inset}H640l16 20v${347 + inset}l-16 20H116l-16-20V${633 - inset}Z" fill="${p.light}" stroke="#34434e" stroke-width="4"/>
      <path d="M118 ${617 - inset}H638l14 18v${343 + inset}l-14 18H118l-14-18V${635 - inset}Z" fill="none" stroke="#f3f6f8" stroke-width="1.5"/>` +
      `</g>`;
  }
  let result = rect(6, 6, 744, 1044, "#b7c0ba", 'rx="29" stroke="#7f9088" stroke-width="4"');
  result += rect(32, 32, 692, 992, "#101f18", 'rx="10"');
  if (card.family === "ice") {
    result += rect(40, 114, 330, 892, `url(#${id}-paper)`);
    result += rect(40, 114, 330, 892, `url(#${id}-ice-pixels)`);
    result += iceLowerPanel(card, id);
  } else {
    const frameGeometry = card.geometry ?? geometry(card.family);
    const panelTop = frameGeometry.art.y + frameGeometry.art.h - 3;
    result += rect(40, panelTop, 676, 1006 - panelTop, p.accent);
    if (card.family === "agenda") {
      const inset = 570 - (frameGeometry.art.y + frameGeometry.art.h);
      result += rect(40, 567 - inset, 676, 439 + inset, `url(#${id}-agenda-blue)`);
      result += rect(88, 620 - inset, 600, 372 + inset, `url(#${id}-paper)`, 'rx="9" stroke="#102f67" stroke-width="5"');
      result += rect(92, 624 - inset, 592, 364 + inset, "none", 'rx="6" stroke="#9fc3e4" stroke-width="2"');
    } else {
      result += rect(40, panelTop, 676, 1006 - panelTop, `url(#${id}-mesh)`);
      const x = card.family === "agenda" ? 88 : 58;
      const insetTop = panelTop + 37;
      result += rect(x, insetTop, 716-x, 1006 - insetTop, `url(#${id}-paper)`, 'rx="10" data-frame-rules-panel="true"');
    }
  }
  return `<g id="${id}-frame-base">${result}</g>`;
}

function upgradeSideAttachments(id, inset) {
  const top = 603 - inset;
  const screw = (x, y) => `<g transform="translate(${x} ${y})"><circle r="8" fill="#25333e" stroke="#e1eaf0" stroke-width="1.5"/><circle r="5.4" fill="url(#${id}-silver-bevel)"/><path d="M-3.5 2.2l7-4.4" stroke="#364853" stroke-width="1.8"/></g>`;
  const slots = (x, y, count, length) => Array.from({length: count}, (_, i) => `<path d="M${x} ${y + i * 10}h${length}" stroke="#263640" stroke-width="5" stroke-linecap="round"/><path d="M${x} ${y + i * 10 + 3}h${length}" stroke="#ecf3f7" stroke-width="1" opacity=".8"/>`).join("");
  return `<g data-frame-detail="upgrade-device-housings">
    <path d="M32 ${top - 35}h23l47 45v87l-12 17v232l-19 38H32Z" fill="url(#${id}-silver-bevel)" stroke="#344854" stroke-width="3"/>
    <path d="M37 ${top - 29}h16l43 42v72l-12 18v236l-17 35H37" fill="none" stroke="#f2f7fa" stroke-width="2"/>
    <path d="M724 ${top - 35}h-23l-45 47v108l14 21v210l20 34h34Z" fill="url(#${id}-silver-bevel)" stroke="#344854" stroke-width="3"/>
    <path d="M719 ${top - 29}h-16l-41 43v100l14 21v214l17 29h26" fill="none" stroke="#f2f7fa" stroke-width="2"/>
    <path d="M43 748l10-12h25l8 12v105l-10 13H43Z" fill="#23313b" stroke="#6e8392" stroke-width="2"/>
    <path d="M48 752h30v94H48Z" fill="#384c5a" stroke="#101c25" stroke-width="2"/>
    ${[0,1,2].map(i => `<g transform="translate(63 ${766 + i * 28})"><rect x="-9" y="-6" width="18" height="12" rx="3" fill="#14232d" stroke="#93a5b1"/><path d="M-5 0h10" stroke="${i === 0 ? '#e5b675' : i === 1 ? '#82c7d4' : '#6b8999'}" stroke-width="4" stroke-linecap="round"/></g>`).join("")}
    <path d="M47 890h32v68H47Z" fill="#3e515f" stroke="#182832" stroke-width="2"/>
    ${slots(53, 901, 5, 20)}
    <path d="M680 713l14-10h21v93l-11 13h-24Z" fill="#304350" stroke="#192a35" stroke-width="2"/>
    ${slots(686, 725, 6, 22)}
    <path d="M672 838l17-12h26v67l-15 13h-28Z" fill="#263a48" stroke="#9db0bd" stroke-width="2"/>
    <path d="M677 843l14-10h18v53l-12 12h-20Z" fill="#6b7d88" stroke="#111f29" stroke-width="1.5"/>
    ${[0,1,2].map(i => `<circle cx="691" cy="${848 + i * 18}" r="5.4" fill="#182a34" stroke="#c5a77e" stroke-width="2"/>`).join("")}
    <path d="M40 1001l28-20 22 20h518" fill="none" stroke="#465f70" stroke-width="5"/>
    <path d="M43 1005l25-18 22 18h518" fill="none" stroke="#e4edf3" stroke-width="1.5"/>
    ${screw(61, top + 36)}${screw(696, top + 38)}${screw(64, 977)}${screw(700, 930)}
  </g>`;
}

function frameOverlay(card, id, p) {
  if (Object.hasOwn(RUNNER_FRAME_PROFILES, card.family)) return runnerFrameOverlay(id, card.family, card.geometry ?? geometry(card.family), card.consoleKind);
  if (card.family === "node") return nodeFrameOverlay(id, card.geometry ?? geometry("node"));
  if (card.family === "operation") return operationFrameOverlay(id, card.geometry ?? geometry("operation"));
  let content = "";
  if (card.family === "upgrade") {
    const frameGeometry = card.geometry ?? geometry(card.family);
    const inset = 570 - (frameGeometry.art.y + frameGeometry.art.h);
    content += `<g transform="translate(0 ${-inset})">`;
    content += `<path d="M40 570H716v33H470l-16-16H306l-16 16H40Z" fill="url(#${id}-silver-bevel)" stroke="#34434e" stroke-width="3"/>`;
    content += path("M43 574H712M44 599H288l16-16h152l16 16h240", "#f0f4f7", 2);
    content += `</g>`;
    content += upgradeSideAttachments(id, inset);
    content += `<path d="M632 921h76v85h-91v-70Z" fill="url(#${id}-silver-bevel)" stroke="#34434e" stroke-width="3"/>`;
    content += path("M634 925h69v76h-81v-63Z", "#f0f4f7", 1.5);
  } else if (card.family === "ice") {
    content += path(splitIceEdge, "#081f31", 14, `filter="url(#${id}-ice-shadow)" opacity=".70" transform="translate(-2 0)"`);
    content += path(splitIceEdge, "#0b2936", 2.5, 'opacity=".85"');
  } else {
    const frameGeometry = card.geometry ?? geometry(card.family);
    const seam = frameGeometry.art.y + frameGeometry.art.h + 18;
    content += rect(40, seam - 20, 676, 38, `url(#${id}-metal)`);
    content += path(`M48 ${seam}H280l18 -13h128l19 20h258`, p.accent, 5);
    content += bolts(seam);
    if (card.family === "agenda") {
      const inset = 570 - (frameGeometry.art.y + frameGeometry.art.h);
      content += `<g transform="translate(0 ${-inset})"><path d="M536 606l20-17h160v42h-26v-15H536Z" fill="url(#${id}-agenda-blue)" stroke="#143d7d" stroke-width="3"/>`;
      content += path("M541 603l17-11h154v34", "#8ab8eb", 2) + "</g>";
      for (let i=0; i<4; i++) content += rect(48, 696+i*67, 28, 30, "#9ac959", 'stroke="#243c35" stroke-width="3" rx="3"');
    }
  }
  content += `<path d="M38 38H629L583 114H38Z" fill="${card.family === "upgrade" ? "#10181e" : "#09140f"}" stroke="${p.accent}" stroke-width="4"/>`;
  content += `<path d="M640 36H716V128l-39 16l-37 -15Z" fill="#172e19" stroke="#86a943" stroke-width="3"/>`;
  for(let i=0;i<7;i++) content += path(`M${648+i*9} 40v${30+(i%3)*10}`, i%2 ? "#426c31" : "#9cba4b", 3);
  return `<g id="${id}-frame-overlay">${content}</g>`;
}

function badge(x, y, label, value, id, round = true, cold = false) {
  const base = round
    ? circle(x,y,53,`url(#${id}-metal)`, `stroke="${cold ? '#18374e' : '#1a3329'}" stroke-width="3"`) + circle(x,y,42,cold ? "#092237" : "#10291d", `stroke="${cold ? '#8bb8d1' : '#8caa7b'}" stroke-width="2"`)
    : rect(x-29,y-35,58,70,"#d3ddbd",'rx="5" stroke="#354b34" stroke-width="4"');
  return base + (label ? `<text x="${x}" y="${y-13}" text-anchor="middle" fill="${round ? '#b4d19b':'#28422c'}" font-family="Arial" font-size="13" font-weight="700">${xml(label)}</text>` : "") + `<text x="${x}" y="${y+(label ? 26 : 18)}" text-anchor="middle" fill="${round ? '#f0f4dc':'#11271d'}" font-family="Impact,Arial Narrow,Arial" font-size="49">${xml(value)}</text>`;
}

function trashBadge(x, y, value) {
  return trashSymbolSvg(x - 35, y - 37, 70, { value });
}

function fieldLayer(card, layout, id, p, mode) {
  if (mode === "background") return `<g id="${id}-fields"/>`;
  const g = card.geometry ?? geometry(card.family);
  let out = `<g id="${id}-field-title"><text x="${g.title.x}" y="${g.title.y}" fill="#f5f4e6" font-family="Impact,Arial Narrow,Arial" font-size="${layout.titleFont}"${layout.titleFitWidth == null ? "" : ` textLength="${layout.titleFitWidth}" lengthAdjust="spacingAndGlyphs"`}>${xml(card.title)}</text></g>`;
  const runner = Object.hasOwn(RUNNER_FRAME_PROFILES, card.family);
  out += `<g id="${id}-field-cost"><text x="677" y="92" text-anchor="middle" fill="${runner ? p.ink : "#fbf9db"}" font-family="Impact,Arial Narrow,Arial" font-size="54">${xml(card.cost)}</text><text x="677" y="119" text-anchor="middle" fill="${runner ? p.ink : "#bbd295"}" font-family="Arial" font-size="15" font-weight="700">${xml(card.costLabel)}</text></g>`;
  out += `<g id="${id}-field-type"><text x="${g.type.x}" y="${g.type.y}" fill="${p.ink}" font-family="${xml(g.type.fontFamily)}" font-size="${layout.typeFont}" font-weight="700" letter-spacing="${g.type.letterSpacing}">${xml(card.typeLabel)}</text></g>`;
  out += `<g id="${id}-field-rules" fill="${g.rules.color}" font-family="${xml(g.rules.fontFamily)}" font-size="${layout.ruleFont}">${layout.lines
    .map((l) =>
      l.items
        ? l.items
            .map((item) =>
              item.kind === "symbol"
                ? frameRuleSymbolSvg({ ...item, color: g.rules.color })
                : `<text x="${item.x}" y="${l.y}"${item.bold ? ' font-weight="700"' : ""}>${xml(item.text)}</text>`,
            )
            .join("")
        : `<text x="${g.rules.x}" y="${l.y}">${xml(l.text)}</text>`,
    )
    .join("")}</g>`;
  if (layout.reminder) {
    const reminder = layout.reminder;
    out += `<g id="${id}-field-reminder" data-card-reminder="${reminder.kind}" fill="${g.rules.color}" opacity="${reminder.kind === "region" ? "1" : ".82"}" font-family="${xml(reminder.fontFamily)}" font-size="${reminder.font}" font-style="${reminder.italic ? "italic" : "normal"}">${reminder.lines.map(line => line.items ? line.items.map(item => `<text x="${item.x}" y="${line.y}"${item.bold ? ' font-weight="700"' : ""}>${xml(item.text)}</text>`).join("") : `<text x="${line.x}" y="${line.y}">${xml(line.text)}</text>`).join("")}</g>`;
  }
  out += flavorTextSvg(layout.flavor, g.rules.color);
  if (card.strength !== null && card.strength !== undefined)
    out += `<g id="${id}-field-strength">${card.family === "ice" ? iceStrengthFieldSvg(card.strength, id) : card.family === "icebreaker" ? runnerStrengthFieldSvg(card.strength, card.locale, card.consoleKind, id) : badge(654, 946, "STR", card.strength, id)}</g>`;
  if (card.family === "program" && (card.strength === null || card.strength === undefined))
    out += `<g id="${id}-field-console">${runnerProgramConsoleSvg(id, card.locale)}</g>`;
  if (card.points !== null && card.points !== undefined)
    out += `<g id="${id}-field-points">${badge(654, 946, card.pointsLabel ?? "POINTS", card.points, id)}</g>`;
  if (card.trash !== null && card.trash !== undefined)
    out += `<g id="${id}-field-trash"${card.family === "upgrade" ? ` filter="url(#${id}-silver-bin)"` : ""}>${trashBadge(668, 963, card.trash)}</g>`;
  out += `<text x="378" y="${card.family === "operation" ? 1014 : 1020}" text-anchor="middle" fill="${card.family === "operation" ? "#765e3e" : card.family === "upgrade" ? "#d7e0e6" : "#b7c7b8"}" font-family="Arial" font-size="14" font-weight="700">${card.footer !== undefined ? xml(card.footer) : mode === "blueprint" ? "MAINTENANCE WINDOW / FRAME BLUEPRINT" : `MAINTENANCE WINDOW / PLAYTEST ${xml(card.draft)} / ${xml(card.id)}`}</text>`;
  return out;
}

function commonScene(id, height = 420, cold = false) {
  let out=rect(0,0,600,height,cold?"#193348":`url(#${id}-art)`);
  out+=`<ellipse cx="400" cy="120" rx="310" ry="240" fill="url(#${id}-glow)"/>`;
  for(let i=0;i<16;i++)out+=path(`M${i*44-110} ${height}L${300+(i-8)*15} 80`,cold?"#67a9b5":"#678b6d",1.5,'opacity=".32"');
  for(let i=0;i<7;i++)out+=path(`M0 ${height-i*i*7}H600`,"#83a18a",1,'opacity=".25"');
  return out;
}

function scene(card,id) {
  const tall=card.family==='ice';
  const h=tall?900:420;
  let out=commonScene(id,h,tall);
  const mint="#b2e9b3", steel="#6d9c98", gold="#cfbc72", blue="#3f829c";
  if(card.id==='K1') {
    for(let i=0;i<12;i++)out+=rect(i*56,145-(i%3)*30,40,270,"#173338",'stroke="#456c69" stroke-width="2"');
    out+=rect(150,78,306,272,"#1b3e49",'rx="16" stroke="#9bb8a2" stroke-width="7"');
    out+=rect(172,100,262,228,"#0b242e",'rx="5" stroke="#5e8493" stroke-width="5"');
    for(let i=0;i<3;i++)out+=rect(202+i*66,154,43,127,i===1?"#b8ce8a":"#729f86",'rx="6" stroke="#c2dfb2" stroke-width="3"');
    out+=path("M168 273H432M273 112v24h56v-24",gold,5);
  } else if(card.id==='K2') {
    for(let i=0;i<10;i++)out+=`<path d="M${i*78-125} 915L${i*58+85} 52l65 49l-20 813Z" fill="${i%2?'#7bbed0':'#a5d7dc'}" opacity="${.22+(i%3)*.1}" stroke="#c9f0e2" stroke-width="2"/>`;
    for(let i=0;i<12;i++)out+=path(`M-60 ${120+i*57}C200 ${20+i*67} 285 ${240+i*51} 680 ${72+i*62}`,"#d2eee5",i%3===0?7:3,`opacity="${.16+(i%4)*.08}"`);
    out+=`<path d="M290 165l92 97l-26 158l-63 57l-60 -57l-25 -158Z" fill="#1b4858" opacity=".74" stroke="#a7dbda" stroke-width="4"/>`;
    out+=path("M239 290l39 -6m31 0l39 6m-69 76l14 25l16 -25", "#d1f1dc",6);
  } else if(card.id==='K3') {
    out+=`<path d="M75 900V125Q300 -45 525 125v775" fill="#122e3c" stroke="#96bcb1" stroke-width="17"/>`;
    for(let i=0;i<8;i++)out+=path(`M${110+i*53} 184V838`,"#49788d",4,'opacity=".65"');
    out+=`<path d="M300 148l153 125l-39 261l-114 135l-115 -135l-37 -261Z" fill="#517e8a" stroke="#bfdccb" stroke-width="6"/>`;
    out+=`<path d="M190 329l85 15l-62 33Zm220 0l-85 15l62 33Z" fill="#c9edb6"/>`;
    out+=path("M298 355v113l-27 24h54M250 548h101", "#0f303c",11);
    out+=circle(248,735,32,gold,'stroke="#e6dfa6" stroke-width="5"')+circle(352,735,32,gold,'stroke="#e6dfa6" stroke-width="5"');
  } else if(card.id==='K4') {
    out+=path("M25 300H160V80h275v218h150",steel,17);
    out+=rect(125,76,350,287,"#1e4443",'stroke="#acbd8f" stroke-width="7" rx="9"');
    for(let i=0;i<5;i++)out+=rect(150+i*62,118,44,179,"#688e63",'rx="7" stroke="#bbd69e" stroke-width="4"');
    for(let i=0;i<5;i++)out+=rect(157+i*62,144,30,89,"#b7d181",'rx="3"');
    out+=path("M135 331H466M105 370h390",mint,5);
  } else if(card.id==='K5') {
    out+=path("M-30 302H230V185h150v118h265",steel,76);
    out+=path("M-30 282H230V165h150v118h265","#a3b5a2",8);
    out+=circle(304,179,91,"#5e271e",'stroke="#bf7354" stroke-width="13"');
    out+=circle(304,179,56,"#213d38",'stroke="#d39d70" stroke-width="11"');
    for(let i=0;i<6;i++){const a=i*Math.PI/3;out+=path(`M304 179l${Math.cos(a)*82} ${Math.sin(a)*82}`,"#b76a48",11);}
    out+=circle(460,114,51,"#ced6ad",'stroke="#566f60" stroke-width="9"');
    out+=path("M460 114l23 -29", "#8a4734",6);
    out+=path("M295 265v83m-32 -2l22 -28", gold,7);
  } else if(card.id==='K6') {
    out+=rect(116,59,327,302,"#59746a",'rx="15" stroke="#c9d2b4" stroke-width="7"');
    out+=rect(141,87,277,238,"#122f33",'rx="4"');
    for(let i=0;i<5;i++)out+=path(`M174 ${130+i*34}h${170-(i%2)*51}`,"#9cc797",7);
    out+=`<path d="M300 270l25 27l57 -67" fill="none" stroke="#d4cc7b" stroke-width="14"/>`;
    out+=rect(203,40,142,39,"#a5b49e",'rx="8"');
    out+=path("M442 310h76v46h-56M113 246H42v100",steel,17);
  } else if(card.id==='R1') {
    const points=[[116,163],[297,61],[493,165],[493,298],[299,399],[116,295]];
    out+=`<polygon points="${points.map(a=>a.join(',')).join(' ')}" fill="#153333" stroke="${mint}" stroke-width="5"/>`;
    out+=path("M116 163l183 104l194 -102M299 267v132M297 61v206M116 295l181 -101l196 104",mint,4);
    for(let i=1;i<5;i++)out+=path(`M${116+i*37} ${163-i*21}l197 104v134M${116+i*37} ${295+i*21}V${163-i*21}`,"#7fa99a",2);
    out+=path("M72 338l143 -81l74 42l188 -111",gold,9);
  } else if(card.id==='R2') {
    for(let i=0;i<8;i++)out+=rect(i*82-12,33+(i%2)*32,69,350,"#284949",'stroke="#537674" stroke-width="3"');
    out+=`<path d="M341 -30l-62 110l45 46l-102 90l57 48l-107 180l122 -137l-26 -55l109 -90l-46 -51l51 -141Z" fill="#d5c68b" stroke="#f1dfb1" stroke-width="6"/>`;
    for(let i=0;i<12;i++)out+=path(`M${225+(i%4)*27} ${58+i*25}l${(i%2?1:-1)*(30+i*3)} ${-24+i}`,"#bad3a6",2,'opacity=".65"');
  } else if(card.id==='R3') {
    out+=`<path d="M132 114l231 -53l114 77v176l-229 59l-116 -78Z" fill="#344d45" stroke="#a3b29c" stroke-width="6"/>`;
    out+=`<path d="M132 114l117 82l228 -58M249 196v177" fill="none" stroke="#9faa90" stroke-width="5"/>`;
    for(let i=0;i<3;i++)out+=`<path d="M${278+i*56} ${210-i*13}l35 -8v83l-35 9Z" fill="#adc889" stroke="#d2dfa5" stroke-width="3"/>`;
    for(let i=0;i<7;i++)out+=path(`M${279+i*26} ${325-i*7}v29l16 9`,gold,5);
    out+=path("M132 242H66v92h100",steel,14);
  } else if(card.id==='R4') {
    out+=rect(328,60,204,186,"#26443e",'rx="8" stroke="#9cae92" stroke-width="5"');
    out+=rect(347,80,165,116,"#102b29",'rx="3"');
    out+=path("M360 154h24l12 -39l17 67l16 -41h67",mint,5);
    out+=circle(199,139,50,"#a3ad88",'stroke="#213d37" stroke-width="5"');
    out+=`<path d="M169 183l67 -9l65 105l-45 58l-129 -10l-22 -60Z" fill="#355249" stroke="#819b82" stroke-width="5"/>`;
    out+=path("M221 219l88 73l103 -8M151 234l77 75", "#a5b38d",22);
    out+=path("M55 356l487 -2l-61 -59H114Z",steel,8);
    out+=path("M382 299l42 -47m-7 -9l13 13",gold,10);
  } else if(card.id==='R5') {
    for(let i=0;i<5;i++)out+=path(`M-30 ${73+i*31}C175 ${62+i*12} 208 ${314-i*36} 630 ${260+i*27}`,i%2?"#ab584e":"#7eaba0",18);
    for(let i=0;i<5;i++)out+=path(`M-20 ${359-i*26}C205 ${330-i*19} 350 ${23+i*41} 640 ${49+i*32}`,i%2?gold:blue,13);
    out+=circle(300,213,75,"#102d29",'stroke="#cad2a0" stroke-width="4"');
    out+=path("M266 173l62 82m-55 8l52 -102",mint,15);
  } else if(card.id==='R6') {
    out+=rect(136,70,335,259,"#344d46",'rx="16" stroke="#adb9a1" stroke-width="6"');
    out+=rect(166,96,271,107,"#0c2826",'rx="4"');
    out+=path("M185 176h50v-46h79v25h103",mint,7);
    out+=rect(207,237,189,28,"#102f27",'rx="5"');
    for(let i=0;i<4;i++)out+=circle(199+i*67,336+(i%2)*14,31,gold,'stroke="#dfd2a0" stroke-width="4"');
    out+=path("M54 387h480",steel,6);
  } else {
    throw new Error(`No own artwork for ${card.id}`);
  }
  out+=rect(0,0,600,h,`url(#${id}-mesh)`);
  return { content: out, height: h };
}

export function illustrationBox(box, placement = null, fit = "xMidYMid slice") {
  if (placement !== null) {
    if (typeof placement !== "object" || Array.isArray(placement) || Object.keys(placement).sort().join("|") !== "fit|topInset" || !Number.isSafeInteger(placement.topInset) || placement.topInset < 0 || placement.topInset >= box.h || !["xMidYMin slice", "xMidYMid slice", "xMidYMax slice"].includes(placement.fit)) throw new Error("Invalid illustration placement");
    return { ...box, y: box.y + placement.topInset, h: box.h - placement.topInset, fit: placement.fit };
  }
  if (!["xMidYMid slice", "xMinYMid slice", "xMaxYMid slice", "xMidYMin slice", "xMidYMax slice"].includes(fit)) throw new Error("Invalid illustration fit");
  return { ...box, fit };
}

export function cardSvg(card, layout, { mode = "filled", illustration = "schematic", artDataUrl = null, artFit = "xMidYMid slice", artPlacement = null } = {}) {
  if (!["filled", "background", "blueprint"].includes(mode)) throw new Error(`Unknown render mode: ${mode}`);
  if (!["schematic", "placeholder", "generated"].includes(illustration)) throw new Error(`Unknown illustration mode: ${illustration}`);
  if (card.family === "ice" && card.iceKind === "sentry" && artPlacement !== null) throw new Error(`Unsupported sentry illustration placement: ${card.id}`);
  if (card.family === "ice" && !["wall", "code_gate", "sentry"].includes(card.iceKind)) throw new Error(`Missing or invalid ICE frame subtype: ${card.id}`);
  if (card.family === "ice" && card.iceKind === "sentry") {
    return sentryCardSvg(card, layout, artDataUrl, { mode, illustration, artFit });
  }
  const id = `mw-${card.id.replace(/[^a-zA-Z0-9-]/g,'')}`;
  const p = {...PALETTES[card.family], family:card.family};
  const g = card.geometry ?? geometry(card.family);
  const splitIce = card.family === "ice";
  // Symmetric bleed keeps the image centred while filling the notches.
  const box = splitIce ? { ...g.art, x: g.art.x - 16, w: g.art.w + 32 } : g.art;
  let art;
  if(mode==='filled' && illustration==='generated') {
    if(typeof artDataUrl!=='string' || !/^data:image\/(?:jpeg|png);base64,[a-z0-9+/=]+$/i.test(artDataUrl)) throw new Error(`Missing or invalid illustration for ${card.id}`);
    const imageBox = illustrationBox(box, artPlacement, artFit);
    art=`<image x="${imageBox.x}" y="${imageBox.y}" width="${imageBox.w}" height="${imageBox.h}" preserveAspectRatio="${imageBox.fit}" href="${artDataUrl}"/>`;
  } else if(mode==='filled' && illustration==='schematic') {
    const s=scene(card,id);
    art=`<svg x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" viewBox="0 0 600 ${s.height}" preserveAspectRatio="xMidYMid slice">${s.content}</svg>`;
  } else {
    art=rect(box.x,box.y,box.w,box.h,`url(#${id}-art)`)+rect(box.x,box.y,box.w,box.h,`url(#${id}-mesh)`);
    art+=path(`M${box.x+24} ${box.y+24}H${box.x+box.w-24}V${box.y+box.h-24}H${box.x+24}Z`,"#8fac93",2,'stroke-dasharray="8 8" opacity=".4"');
    if(mode==='blueprint' || mode==='filled')art+=`<text x="${box.x+box.w/2}" y="${box.y+box.h/2}" text-anchor="middle" fill="#bad4a9" font-family="Arial" font-size="30">ARTWORK</text>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="${id}-title ${id}-desc">
  <title id="${id}-title">${xml(card.title)}</title><desc id="${id}-desc">${xml(card.typeLabel)}. ${xml(card.paragraphs.join(' '))}</desc>
  ${definitions(id,p,g,splitIce)}
  ${frameBase(card,id,p)}
  <g id="${id}-artwork" clip-path="url(#${id}-artclip)">${art}</g>
  ${frameOverlay(card,id,p)}
  ${fieldLayer(card,layout,id,p,mode)}
</svg>
`;
}
