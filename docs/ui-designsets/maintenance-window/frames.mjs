// Own vector study frames. No imported card imagery or official frame assets.
import {
  frameRuleSymbolSvg,
  trashSymbolSvg,
} from "../../../scripts/lib/card-rule-symbols.mjs";

export const WIDTH = 756;
export const HEIGHT = 1056;
export const FAMILIES = [
  "agenda", "ice", "node", "upgrade", "operation",
  "program", "icebreaker", "hardware", "resource", "prep",
];

const PALETTES = {
  agenda: { accent: "#205bb8", light: "#f0f3e6", ink: "#172a32", metal: "#718eb6" },
  ice: { accent: "#85cdbb", light: "#d7f0dc", ink: "#152f2b", metal: "#80afa2" },
  node: { accent: "#7cb242", light: "#e8efb9", ink: "#1c3021", metal: "#7e9b51" },
  upgrade: { accent: "#c4cdd4", light: "#e3e8ec", ink: "#20272d", metal: "#8998a5" },
  operation: { accent: "#a35d33", light: "#f1e5c8", ink: "#2a180e", metal: "#a85c2b" },
  program: { accent: "#a4b49e", light: "#0d1b14", ink: "#c4e7ac", metal: "#9cae9b" },
  icebreaker: { accent: "#a4b49e", light: "#0d1b14", ink: "#c4e7ac", metal: "#9cae9b" },
  hardware: { accent: "#b9b874", light: "#111c13", ink: "#c7e7a3", metal: "#9d9f79" },
  resource: { accent: "#8ea99b", light: "#101d15", ink: "#c5e5ac", metal: "#879f90" },
  prep: { accent: "#8eac5d", light: "#101b13", ink: "#c9e8aa", metal: "#92a282" },
};

export const xml = (s) => String(s).replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
}[c]));

export function geometry(family) {
  if (!PALETTES[family]) throw new Error(`Unknown frame family: ${family}`);
  if (family === "ice")
    return {
      art: { x: 366, y: 42, w: 350, h: 964 },
      title: { x: 54, y: 98, width: 514, max: 57, min: 38 },
      type: { x: 66, y: 198, width: 280, max: 31 },
      rules: {
        x: 65,
        y: 259,
        width: 281,
        bottom: 746,
        max: 31,
        min: 28,
        color: PALETTES.ice.ink,
        exclusions: [],
      },
    };
  const agenda = family === "agenda";
  const operation = family === "operation";
  const upgrade = family === "upgrade";
  return {
    art: { x: 40, y: 42, w: 676, h: 528 },
    title: { x: 54, y: 98, width: 514, max: 57, min: 38 },
    type: { x: operation ? 104 : agenda ? 103 : upgrade ? 76 : 70, y: operation ? 669 : agenda ? 660 : 645, width: operation ? 548 : agenda ? 568 : upgrade ? 600 : 610, max: 33 },
    rules: {
      x: operation ? 104 : agenda ? 103 : upgrade ? 76 : 72,
      y: operation ? 717 : agenda ? 708 : 694,
      width: operation ? 548 : agenda ? 563 : upgrade ? 600 : 606,
      bottom: operation ? 957 : 977,
      exclusions: ["agenda", "icebreaker"].includes(family)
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
      max: 31,
      min: 28,
      color: PALETTES[family].ink,
    },
  };
}

export function templateCard(family) {
  if (!FAMILIES.includes(family)) throw new Error(`Unknown template: ${family}`);
  return {
    id: `template-${family}`, title: "CARD NAME", family,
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

function definitions(id, p) {
  const darkRules = ["program", "icebreaker", "hardware", "resource", "prep"].includes(p.family);
  const operation = p.family === "operation";
  const agenda = p.family === "agenda";
  const upgrade = p.family === "upgrade";
  const paperEnd = darkRules ? "#26392a" : operation ? "#dbc492" : agenda ? "#dbe7e8" : p.metal;
  return `<defs>
    <linearGradient id="${id}-metal" x1="0" x2="1" y1="0" y2="0.8"><stop stop-color="#c0c7b8"/><stop offset=".24" stop-color="#53665b"/><stop offset=".48" stop-color="#aeb8a3"/><stop offset=".76" stop-color="#3d5046"/><stop offset="1" stop-color="#9daa94"/></linearGradient>
    ${upgrade ? `<linearGradient id="${id}-silver" x1="0" y1="0" x2="1" y2=".25"><stop stop-color="#8c9ba7"/><stop offset=".18" stop-color="#dce4ea"/><stop offset=".37" stop-color="#a9b6c0"/><stop offset=".57" stop-color="#e4ebf0"/><stop offset=".8" stop-color="#8a99a5"/><stop offset="1" stop-color="#c1ccd4"/></linearGradient>
    <linearGradient id="${id}-silver-bevel" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#f0f4f7"/><stop offset=".3" stop-color="#aab7c1"/><stop offset=".7" stop-color="#d3dde4"/><stop offset="1" stop-color="#70818e"/></linearGradient>
    <pattern id="${id}-brushed" width="96" height="8" patternUnits="userSpaceOnUse"><path d="M0 1H96M12 5H81" stroke="#fff" stroke-width=".7" opacity=".19"/><path d="M0 3H74M23 7H96" stroke="#26343f" stroke-width=".6" opacity=".16"/></pattern>
    <filter id="${id}-silver-bin"><feColorMatrix type="saturate" values="0"/></filter>` : ""}
    <linearGradient id="${id}-plate" x2="0.2" y2="1"><stop stop-color="${p.accent}"/><stop offset=".5" stop-color="${p.metal}"/><stop offset="1" stop-color="#23372c"/></linearGradient>
    <linearGradient id="${id}-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.light}"/><stop offset=".5" stop-color="${p.light}"/><stop offset="1" stop-color="${paperEnd}" stop-opacity="${darkRules || operation || agenda ? '1' : '.45'}"/></linearGradient>
    <linearGradient id="${id}-art" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#071b24"/><stop offset=".55" stop-color="#183b3a"/><stop offset="1" stop-color="#051416"/></linearGradient>
    <radialGradient id="${id}-glow"><stop stop-color="#d0f7bd" stop-opacity=".85"/><stop offset=".25" stop-color="#8bc4af" stop-opacity=".25"/><stop offset="1" stop-color="#83d2bb" stop-opacity="0"/></radialGradient>
    <pattern id="${id}-mesh" width="23" height="23" patternUnits="userSpaceOnUse"><path d="M23 0H0V23" fill="none" stroke="#e1f9cd" stroke-width=".65" opacity=".14"/></pattern>
    ${p.family === "agenda" ? `<pattern id="${id}-agenda-blue" width="32" height="32" patternUnits="userSpaceOnUse">
      <rect width="32" height="32" fill="#205bb8"/>
      <path d="M-8 8L8-8M0 32L32 0M24 40L40 24" stroke="#3976ce" stroke-width="3"/>
      <path d="M0 16H16V32M16 0V16H32" fill="none" stroke="#16458c" stroke-width="1.2" opacity=".65"/>
    </pattern>` : ""}
    ${operation ? `<pattern id="${id}-operation-copper" width="64" height="64" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#98602f"/>
      <path d="M-8 18H18V4H44V20H72M10 72V46H30V32H58V54H72" fill="none" stroke="#59351f" stroke-width="9" stroke-linejoin="round"/>
      <path d="M-8 16H16V2H42V18H72M8 72V44H28V30H56V52H72" fill="none" stroke="#d0a466" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="43" cy="48" r="7" fill="#74451f" stroke="#c99550" stroke-width="3"/>
      <circle cx="43" cy="48" r="2" fill="#e4c48b"/>
      <path d="M0 61H20M51 7H64" stroke="#c79654" stroke-width="2"/>
    </pattern>` : ""}
    <filter id="${id}-grain"><feTurbulence type="fractalNoise" baseFrequency=".42" numOctaves="2" seed="29"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".13"/></feComponentTransfer><feBlend in="SourceGraphic" mode="soft-light"/></filter>
    <clipPath id="${id}-outer"><rect x="32" y="32" width="692" height="992" rx="10"/></clipPath>
    <clipPath id="${id}-artclip"><rect x="${geometry(p.family).art.x}" y="${geometry(p.family).art.y}" width="${geometry(p.family).art.w}" height="${geometry(p.family).art.h}" rx="8"/></clipPath>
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

function bolts(p) {
  return [[54, 588], [702, 588], [54, 1002], [702, 1002]].map(([x, y]) =>
    circle(x, y, 12, "#839382", 'stroke="#1d3027" stroke-width="3"') +
    path(`M${x-6} ${y+5}l12 -10`, "#34483d", 3),
  ).join("");
}

function frameBase(card, id, p) {
  if (card.family === "upgrade") {
    return `<g id="${id}-frame-base" data-frame-material="brushed-silver">` +
      rect(6, 6, 744, 1044, `url(#${id}-silver)`, 'rx="29" stroke="#6b7c89" stroke-width="4"') +
      rect(6, 6, 744, 1044, `url(#${id}-brushed)`, 'rx="29"') +
      rect(12, 12, 732, 1032, "none", 'rx="24" stroke="#edf3f7" stroke-width="1.5"') +
      rect(32, 32, 692, 992, "#202a32", 'rx="10" stroke="#566773" stroke-width="2"') +
      rect(40, 568, 676, 438, `url(#${id}-silver)`) +
      rect(40, 568, 676, 438, `url(#${id}-brushed)`) +
      `<path d="M78 613H678l20 20v347l-20 20H78l-20-20V633Z" fill="${p.light}" stroke="#34434e" stroke-width="4"/>
      <path d="M79 617H677l17 18v343l-18 18H80l-18-18V635Z" fill="none" stroke="#f3f6f8" stroke-width="1.5"/>` +
      `</g>`;
  }
  let result = rect(6, 6, 744, 1044, "#b7c0ba", 'rx="29" stroke="#7f9088" stroke-width="4"');
  result += rect(32, 32, 692, 992, "#101f18", 'rx="10"');
  if (card.family === "ice") {
    result += rect(40, 114, 330, 892, `url(#${id}-paper)`);
    result += rect(40, 114, 330, 892, `url(#${id}-mesh)`);
    for (let row = 0; row < 9; row++) {
      result += rect(44 + (row%3)*26, 127 + row*63, 287 - (row%4)*16, 39, "#79c7b6", 'opacity=".13"');
    }
  } else {
    result += rect(40, 567, 676, 439, p.accent);
    if (card.family === "agenda") {
      result += rect(40, 567, 676, 439, `url(#${id}-agenda-blue)`);
      result += rect(88, 620, 600, 372, `url(#${id}-paper)`, 'rx="9" stroke="#102f67" stroke-width="5"');
      result += rect(92, 624, 592, 364, "none", 'rx="6" stroke="#9fc3e4" stroke-width="2"');
    } else if (card.family === "operation") {
      // The opaque inset keeps the type pattern on the enclosing plate only.
      result += rect(40, 567, 676, 439, `url(#${id}-operation-copper)`);
      result += rect(86, 630, 584, 348, `url(#${id}-paper)`, 'rx="10" stroke="#3d2919" stroke-width="7"');
      result += rect(90, 634, 576, 340, "none", 'rx="7" stroke="#edd5a3" stroke-width="2.5"');
    } else {
      result += rect(40, 567, 676, 439, `url(#${id}-mesh)`);
      const x = card.family === "agenda" ? 88 : 58;
      result += rect(x, 604, 716-x, 402, `url(#${id}-paper)`, 'rx="10"');
    }
  }
  return `<g id="${id}-frame-base">${result}</g>`;
}

function frameOverlay(card, id, p) {
  let content = "";
  if (card.family === "upgrade") {
    content += `<path d="M40 570H716v33H470l-16-16H306l-16 16H40Z" fill="url(#${id}-silver-bevel)" stroke="#34434e" stroke-width="3"/>`;
    content += path("M43 574H712M44 599H288l16-16h152l16 16h240", "#f0f4f7", 2);
    for (const [x, mirror] of [[32, false], [724, true]]) {
      const transform = `translate(${x} 0) scale(${mirror ? -1 : 1} 1)`;
      content += `<g transform="${transform}">
        <path d="M0 568l44 32-20 23L0 600Z" fill="url(#${id}-silver-bevel)" stroke="#354550" stroke-width="2"/>
        <path d="M2 572l37 28-16 18" fill="none" stroke="#f0f4f7" stroke-width="2"/>
        <path d="M0 753h24v221l24 28-24 22H0Z" fill="url(#${id}-silver-bevel)" stroke="#455764" stroke-width="2"/>
        <path d="M3 757h17v219l22 26" fill="none" stroke="#e6eef4" stroke-width="1.5"/>
        ${[661, 678, 695].map(y => rect(-14, y, 27, 7, "#26343e", 'rx="2" stroke="#e4ebf0" stroke-width="1"')).join("")}
      </g>`;
    }
    content += `<path d="M632 921h76v85h-91v-70Z" fill="url(#${id}-silver-bevel)" stroke="#34434e" stroke-width="3"/>`;
    content += path("M634 925h69v76h-81v-63Z", "#f0f4f7", 1.5);
  } else if (card.family === "ice") {
    content += path("M368 117v137h-14v81h14v158h-18v85h18v147h-15v93h15v188", "#102e26", 7);
    for (let i=0; i<10; i++) content += path(`M${56+i*26} 999V${816+(i%4)*21}h${32+(i%3)*23}v-50`, "#79aa8f", 4, 'opacity=".8"');
  } else {
    content += rect(40, 568, 676, 38, `url(#${id}-metal)`);
    content += path("M48 588H280l18 -13h128l19 20h258", p.accent, 5);
    if (card.family === "operation") {
      content += `<path d="M548 606l20 -17h148v45h-23v-18H548Z" fill="url(#${id}-operation-copper)" stroke="#59351f" stroke-width="3"/>`;
      content += path("M553 604l17 -12h142v37", "#e4bd7a", 2);
    }
    content += bolts(p);
    if (card.family === "agenda") {
      content += `<path d="M536 606l20-17h160v42h-26v-15H536Z" fill="url(#${id}-agenda-blue)" stroke="#143d7d" stroke-width="3"/>`;
      content += path("M541 603l17-11h154v34", "#8ab8eb", 2);
      for (let i=0; i<4; i++) content += rect(48, 696+i*67, 28, 30, "#9ac959", 'stroke="#243c35" stroke-width="3" rx="3"');
    }
    if (card.family === "hardware") {
      for (let i=0; i<6; i++) content += `<path d="M690 ${752+i*40}l26 -27v23l-26 27Z" fill="#d7c557"/>`;
    }
    if (card.family === "resource") {
      content += path("M47 652q32 22 0 55q-22 26 0 52q26 26 0 55q-23 26 0 52q26 26 0 55", "#485f4e", 15);
      content += path("M47 652q32 22 0 55q-22 26 0 52q26 26 0 55q-23 26 0 52q26 26 0 55", "#a7b88e", 3);
    }
    if (card.family === "prep") {
      content += path("M700 672v99h-14v54h15v79h-11v81", "#8eac6e", 6);
    }
  }
  content += `<path d="M38 38H629L583 114H38Z" fill="${card.family === "upgrade" ? "#10181e" : "#09140f"}" stroke="${p.accent}" stroke-width="4"/>`;
  content += `<path d="M640 36H716V128l-39 16l-37 -15Z" fill="#172e19" stroke="#86a943" stroke-width="3"/>`;
  for(let i=0;i<7;i++) content += path(`M${648+i*9} 40v${30+(i%3)*10}`, i%2 ? "#426c31" : "#9cba4b", 3);
  return `<g id="${id}-frame-overlay">${content}</g>`;
}

function badge(x, y, label, value, id, round = true) {
  const base = round
    ? circle(x,y,53,`url(#${id}-metal)`, 'stroke="#1a3329" stroke-width="3"') + circle(x,y,42,"#10291d", 'stroke="#8caa7b" stroke-width="2"')
    : rect(x-29,y-35,58,70,"#d3ddbd",'rx="5" stroke="#354b34" stroke-width="4"');
  return base + `<text x="${x}" y="${y-13}" text-anchor="middle" fill="${round ? '#b4d19b':'#28422c'}" font-family="Arial" font-size="13" font-weight="700">${xml(label)}</text><text x="${x}" y="${y+26}" text-anchor="middle" fill="${round ? '#f0f4dc':'#11271d'}" font-family="Impact,Arial Narrow,Arial" font-size="49">${xml(value)}</text>`;
}

function trashBadge(x, y, value) {
  return trashSymbolSvg(x - 35, y - 37, 70, { value });
}

function fieldLayer(card, layout, id, p, mode) {
  if (mode === "background") return `<g id="${id}-fields"/>`;
  const g = geometry(card.family);
  let out = `<g id="${id}-field-title"><text x="${g.title.x}" y="${g.title.y}" fill="#f5f4e6" font-family="Impact,Arial Narrow,Arial" font-size="${layout.titleFont}">${xml(card.title)}</text></g>`;
  out += `<g id="${id}-field-cost"><text x="677" y="92" text-anchor="middle" fill="#fbf9db" font-family="Impact,Arial Narrow,Arial" font-size="54">${xml(card.cost)}</text><text x="677" y="119" text-anchor="middle" fill="#bbd295" font-family="Arial" font-size="15" font-weight="700">${xml(card.costLabel)}</text></g>`;
  out += `<g id="${id}-field-type"><text x="${g.type.x}" y="${g.type.y}" fill="${p.ink}" font-family="${card.family === "ice" ? "Georgia,serif" : "Arial,sans-serif"}" font-size="${layout.typeFont}" font-weight="700">${xml(card.typeLabel)}</text></g>`;
  out += `<g id="${id}-field-rules" fill="${g.rules.color}" font-family="Arial,sans-serif" font-size="${layout.ruleFont}">${layout.lines
    .map((l) =>
      l.items
        ? l.items
            .map((item) =>
              item.kind === "symbol"
                ? frameRuleSymbolSvg({ ...item, color: g.rules.color })
                : `<text x="${item.x}" y="${l.y}">${xml(item.text)}</text>`,
            )
            .join("")
        : `<text x="${g.rules.x}" y="${l.y}">${xml(l.text)}</text>`,
    )
    .join("")}</g>`;
  if (layout.reminder) {
    const reminder = layout.reminder;
    out += `<g id="${id}-field-reminder" data-card-reminder="unique" fill="${g.rules.color}" opacity=".82" font-family="Arial,sans-serif" font-size="${reminder.font}">${reminder.lines.map(line => `<text x="${g.rules.x}" y="${line.y}">${xml(line.text)}</text>`).join("")}</g>`;
  }
  if (card.strength !== null && card.strength !== undefined)
    out += `<g id="${id}-field-strength">${badge(card.family === "ice" ? 116 : 654, 946, "STR", card.strength, id)}</g>`;
  if (card.points !== null && card.points !== undefined)
    out += `<g id="${id}-field-points">${badge(654, 946, card.pointsLabel ?? "POINTS", card.points, id)}</g>`;
  if (card.trash !== null && card.trash !== undefined)
    out += `<g id="${id}-field-trash"${card.family === "upgrade" ? ` filter="url(#${id}-silver-bin)"` : ""}>${trashBadge(668, 963, card.trash)}</g>`;
  out += `<text x="378" y="1020" text-anchor="middle" fill="${card.family === "upgrade" ? "#d7e0e6" : "#b7c7b8"}" font-family="Arial" font-size="14" font-weight="700">${card.footer !== undefined ? xml(card.footer) : mode === "blueprint" ? "MAINTENANCE WINDOW / FRAME BLUEPRINT" : `MAINTENANCE WINDOW / PLAYTEST ${xml(card.draft)} / ${xml(card.id)}`}</text>`;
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

export function cardSvg(card, layout, { mode = "filled", illustration = "schematic", artDataUrl = null, artFit = "xMidYMid slice" } = {}) {
  if (!["filled", "background", "blueprint"].includes(mode)) throw new Error(`Unknown render mode: ${mode}`);
  if (!["schematic", "placeholder", "generated"].includes(illustration)) throw new Error(`Unknown illustration mode: ${illustration}`);
  const id = `mw-${card.id.replace(/[^a-zA-Z0-9-]/g,'')}`;
  const p = {...PALETTES[card.family], family:card.family};
  const box = geometry(card.family).art;
  let art;
  if(mode==='filled' && illustration==='generated') {
    if(typeof artDataUrl!=='string' || !/^data:image\/(?:jpeg|png);base64,[a-z0-9+/=]+$/i.test(artDataUrl)) throw new Error(`Missing or invalid illustration for ${card.id}`);
    if(!['xMidYMid slice','xMinYMid slice','xMaxYMid slice'].includes(artFit)) throw new Error(`Invalid illustration fit for ${card.id}`);
    art=`<image x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" preserveAspectRatio="${artFit}" href="${artDataUrl}"/>`;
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
  ${definitions(id,p)}
  ${frameBase(card,id,p)}
  <g id="${id}-artwork" clip-path="url(#${id}-artclip)">${art}</g>
  ${frameOverlay(card,id,p)}
  ${fieldLayer(card,layout,id,p,mode)}
</svg>
`;
}
