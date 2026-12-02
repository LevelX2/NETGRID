// Own PCB-style Node frame. Artwork and printed fields remain separate layers.
const line = (d, color, width = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const panel = (d, fill, stroke = "#253c24", width = 3, attributes = "") => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${attributes}/>`;
const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#202d24" stroke="#9ca88a" stroke-width="2"/>${line(`M${x - 4} ${y + 3}l8-6`, "#c2cbb1", 2)}`;

export function nodeFrameBase(id, geometry) {
  const artBottom = geometry.art.y + geometry.art.h;
  return `<g id="${id}-frame-base" data-frame-material="node-pcb">
    <defs>
      <linearGradient id="${id}-node-pcb" x2="1" y2="1"><stop stop-color="#426629"/><stop offset=".42" stop-color="#173526"/><stop offset="1" stop-color="#659830"/></linearGradient>
      <pattern id="${id}-node-dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#b4cf74" fill-opacity=".16"/></pattern>
    </defs>
    <rect x="6" y="6" width="744" height="1044" rx="25" fill="#596253" stroke="#768472" stroke-width="4"/>
    <rect x="18" y="18" width="720" height="1020" rx="14" fill="#142a20" stroke="#d0d6bc" stroke-opacity=".4"/>
    <rect x="32" y="32" width="692" height="992" rx="5" fill="url(#${id}-node-pcb)"/>
    <rect x="32" y="${artBottom - 10}" width="692" height="${1034 - artBottom}" fill="url(#${id}-node-pcb)"/>
    <rect x="32" y="${artBottom - 10}" width="692" height="${1034 - artBottom}" fill="url(#${id}-node-dots)"/>
    ${panel(`M87 ${artBottom + 44}l16-12h588l10 15V989l-17 10H87Z`, "#e8edca", "#0e291b", 5, 'data-frame-rules-panel="true"')}
  </g>`;
}

export function nodeFrameOverlay(id, geometry) {
  const artBottom = geometry.art.y + geometry.art.h;
  const inset = 570 - artBottom;
  let out = panel(`M40 ${artBottom - 3}h227l18-15h123l25 15h283v35H435l-19-13h-129l-18 13H40Z`, "#1a3221", "#8daa58", 3);
  out += line(`M43 ${artBottom + 5}H263l20-16h124l24 16h282`, "#a9b775", 2);
  out += screw(52, artBottom + 18) + screw(703, artBottom + 18);
  out += `<g data-frame-detail="node-pcb-bus">`;
  out += panel(`M32 ${artBottom + 32}h40l9 14v68l-13 13V872l13 14v70l-15 17H32Z`, "#2d4d29", "#9aad69", 2);
  for (let i = 0; i < 4; i++) {
    const y = artBottom + 143 + i * 34;
    out += `<rect x="45" y="${y}" width="23" height="19" rx="1" fill="#14271b" stroke="#afaa60" stroke-width="2"/>`;
    out += line(`M50 ${y + 7}h13`, "#8c975d", 2);
  }
  out += line(`M42 ${625 - inset}v39l11 11v22M63 ${626 - inset}v29l10 12M42 890v46l10 10v29M64 900v26l10 10v28`, "#c5bf79", 3);
  out += `<circle cx="53" cy="${698 - inset}" r="4" fill="#14271b" stroke="#d0c989" stroke-width="2"/><circle cx="74" cy="963" r="4" fill="#14271b" stroke="#d0c989" stroke-width="2"/>`;
  out += panel(`M704 ${621 - inset}h20v73l-11 13v111l-9 12Z`, "#253f25", "#7d9e50", 2);
  for (let i = 0; i < 5; i++) out += line(`M710 ${637 - inset + i * 13}h10`, "#bdd18c", 3);
  out += panel("M642 910h82v97H619v-38l23-21Z", "#29472a", "#86a349", 3);
  out += line("M652 916h63v84h-89v-27l22-22Z", "#bdc88b", 2);
  out += line("M40 1008h76l13-10h342l17 10h117", "#97ba57", 3);
  out += `</g>`;
  out += panel("M38 38H629L583 114H38Z", "#0a1610", "#a4b391", 3);
  out += line("M40 118H584l47-78", "#1c2b21", 5);
  out += line("M42 113H581l44-73", "#d2d7bd", 2);
  out += panel("M638 35h78v91l-17 18h-61Z", "#173a1f", "#91b951", 3);
  for (let i = 0; i < 6; i++) out += line(`M${646 + i * 12} 40v${12 + i % 3 * 7}l${i % 2 ? -7 : 7} 7v${13 + i % 2 * 12}`, i % 2 ? "#4e8f38" : "#91c24c", 3);
  return `<g id="${id}-frame-overlay">${out}</g>`;
}
