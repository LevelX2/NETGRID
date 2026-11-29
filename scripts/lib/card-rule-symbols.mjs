// Shared display-only symbols already used by the localized card renderer.
// Raw wording stays attached to every token; this does not change card rules.
export function actionSymbolSvg(x, y, size, glow = true) {
  const pointX = x + size * 1.05;
  const midY = y + size / 2;
  const leftTopX = x + size * 0.18;
  const leftBottomX = x;
  const leftTopY = y + size * 0.08;
  const leftBottomY = y + size * 0.92;
  return `<g${glow ? ' filter="url(#softGlow)"' : ""}>
    <path d="M${leftTopX} ${leftTopY} L${pointX} ${midY} L${leftBottomX} ${leftBottomY} Z" fill="#062238" stroke="#09243d" stroke-width="8" stroke-linejoin="round"/>
    <path d="M${leftTopX + 7} ${leftTopY + 8} L${pointX - 9} ${midY} L${leftBottomX + 10} ${leftBottomY - 8} Z" fill="#0d77a0" stroke="#effcff" stroke-width="4" stroke-linejoin="round"/>
    <path d="M${leftTopX + 18} ${leftTopY + 18} L${pointX - 22} ${midY} L${leftBottomX + 24} ${leftBottomY - 19} Z" fill="#d9fbff" opacity="0.88"/>
    <path d="M${leftTopX + 9} ${leftTopY + 12} L${leftBottomX + 12} ${leftBottomY - 12}" stroke="#06344f" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
  </g>`;
}

export function gridmarkSymbolSvg(
  x,
  y,
  size,
  amount,
  ink = "#04111d",
  outlined = false,
) {
  const symbolSize = Math.round(size * 0.92);
  const numberSize = size * 0.78;
  const label = amount && amount > 1 ? String(amount) : "";
  const numberWidth = label.length * numberSize * 0.58;
  const symbolX = label ? x + numberWidth + size * 0.42 : x;
  const symbolY = y + size * 0.06;
  const centerX = symbolX + symbolSize / 2;
  const centerY = symbolY + symbolSize / 2;
  const numberY = y + size * 0.73;
  return `<g>
    ${label ? `<text x="${x}" y="${numberY}" font-family="Arial Narrow, Bahnschrift Condensed, Arial, sans-serif" font-size="${numberSize}" font-weight="950" fill="${ink}">${label}</text>` : ""}
    <circle cx="${centerX}" cy="${centerY}" r="${symbolSize * 0.5}" fill="#e8ae16"${outlined ? ` stroke="${ink}" stroke-width="3"` : ""}/>
    <circle cx="${centerX - symbolSize * 0.07}" cy="${centerY - symbolSize * 0.08}" r="${symbolSize * 0.38}" fill="#ffd65f"/>
    <circle cx="${centerX - symbolSize * 0.2}" cy="${centerY - symbolSize * 0.2}" r="${symbolSize * 0.11}" fill="#fff4b0" opacity="0.9"/>
  </g>`;
}

/** The existing 70-unit frame bin, including its optional printed trash price. */
export function trashSymbolSvg(x, y, size, { value } = {}) {
  const scale = size / 70;
  const label =
    value === undefined
      ? ""
      : String(value).replace(
          /[&<>"']/gu,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&apos;",
            })[c],
        );
  return `<g data-card-symbol="trash" transform="translate(${x + size / 2} ${y + 37 * scale}) scale(${scale})" fill="none" stroke="#203b2e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-10 -31v-6h20v6"/>
    <path d="M-30 -27h60" stroke-width="5"/>
    <path d="M-25 -22l4 51q0 4 5 4h32q5 0 5-4l4-51Z" fill="#dce4c6"/>
    <path d="M-18 -15l2 35M18 -15l-2 35" stroke="#9eae8c" stroke-width="2"/>
    ${value === undefined ? "" : `<text x="0" y="20" text-anchor="middle" fill="#152e21" stroke="none" font-family="Impact,Arial Narrow,Arial" font-size="42">${label}</text>`}
  </g>`;
}

function simpleCostFragment(text) {
  return (
    text
      .replace(
        /\b(?:(?:an?|one|two|eine|zwei|0|[1-9]\d*)\s+(?:actions?|Aktion(?:en)?|credits?)|action|Aktion)\b/giu,
        "",
      )
      .replace(/\b(?:pay|spend|bezahle|bezahlen|zahle|zahlen|and|und)\b/giu, "")
      .replace(/[\s,+]/gu, "") === ""
  );
}

/** Recognize costs only, with an exact canonical self-reference supplied by the caller. */
function selfTrashCosts(text, cardTitle) {
  if (cardTitle === undefined) return [];
  if (
    typeof cardTitle !== "string" ||
    !cardTitle ||
    cardTitle !== cardTitle.trim()
  )
    throw Error(
      "Printed self-trash requires the unadorned canonical card title",
    );
  const title = cardTitle.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:trash(?:e)?\\s+${title}(?:\\s+(?:as\\s+(?:a\\s+)?costs?|als\\s+Kosten))?|${title}\\s+als\\s+Kosten\\s+trashen)(?![\\p{L}\\p{N}_])`,
    "giu",
  );
  const costs = [];
  for (const match of text.matchAll(pattern)) {
    const raw = match[0];
    const tail = /^([^.:;!?\n]*):/u.exec(text.slice(match.index + raw.length));
    if (!tail) continue;
    const before = text.slice(0, match.index);
    let start = 0;
    for (const boundary of before.matchAll(/[.!?;]\s+|\n+|[—–]\s*/gu))
      start = boundary.index + boundary[0].length;
    const prefix = before.slice(start);
    const explicit =
      /\bas\s+(?:a\s+)?costs?$/iu.test(raw) ||
      /\bals\s+Kosten(?:\s+trashen)?$/iu.test(raw);
    const costHeading =
      simpleCostFragment(prefix) && simpleCostFragment(tail[1]);
    const ownPrefix = /(?:\byou\s+may\b|\bdarfst\s+du\b)([^.:;!?\n]*)$/iu.exec(
      prefix,
    );
    const explicitOwnCost =
      explicit &&
      tail[1].trim() === "" &&
      (simpleCostFragment(prefix) ||
        (ownPrefix && simpleCostFragment(ownPrefix[1])));
    if (costHeading || explicitOwnCost)
      costs.push({ index: match.index, raw, symbol: "trash" });
  }
  return costs;
}

/** Nonbreaking groups preserve punctuation next to a symbol. */
export function ruleTextGroups(text, { cardTitle } = {}) {
  const groups = [];
  let spaced = true;
  let whitespace = "";
  const add = (item) => {
    if (spaced || groups.length === 0)
      groups.push({ raw: "", items: [], leadingWhitespace: whitespace });
    const group = groups.at(-1);
    group.raw += item.raw;
    group.items.push(item);
    spaced = false;
    whitespace = "";
  };
  const plain = (value) => {
    for (const part of value.match(/\s+|\S+/gu) ?? []) {
      if (/^\s+$/u.test(part)) {
        spaced = true;
        whitespace += part;
      } else add({ kind: "text", text: part, raw: part });
    }
  };
  const pattern =
    /\b(?:spend\s+(?:an?|one|two|[1-9]\d*)\s+actions?|(?:an?|one|two|[1-9]\d*)\s+actions?|(?:eine|zwei|[1-9]\d*)\s+Aktion(?:en)?|[1-9]\d*\s+credits?)\b|\bAction(?=\s*[:,])/giu;
  const trash = selfTrashCosts(text, cardTitle);
  const matches = [...text.matchAll(pattern)]
    .filter(
      (match) =>
        !trash.some(
          (cost) =>
            match.index < cost.index + cost.raw.length &&
            match.index + match[0].length > cost.index,
        ),
    )
    .map((match) => ({ index: match.index, raw: match[0] }));
  matches.push(...trash);
  matches.sort((a, b) => a.index - b.index);
  let cursor = 0;
  for (const match of matches) {
    const raw = match.raw;
    plain(text.slice(cursor, match.index));
    if (match.symbol === "trash") {
      add({ kind: "symbol", symbol: "trash", amount: 1, raw });
      cursor = match.index + raw.length;
      continue;
    }
    const isCredit = /credits?$/iu.test(raw);
    const count = /\d+/u.exec(raw)?.[0];
    const amount = count ? Number(count) : /\b(two|zwei)\b/iu.test(raw) ? 2 : 1;
    if (!Number.isSafeInteger(amount) || amount < 1)
      throw Error("Invalid printed symbol amount");
    // A bare 'action' is a cost heading only, not a generic phase noun.
    const prefix = text.slice(0, match.index),
      costStart = prefix.trim().length === 0 || /[:;—–]\s*$/u.test(prefix);
    if (/^action$/iu.test(raw) && !costStart) plain(raw);
    else if (/^spend\s/iu.test(raw) && !costStart) {
      const leading = /^spend\s+/iu.exec(raw)[0];
      plain(leading);
      add({
        kind: "symbol",
        symbol: "action",
        amount,
        raw: raw.slice(leading.length),
      });
    } else
      add({
        kind: "symbol",
        symbol: isCredit ? "gridmark" : "action",
        amount,
        raw,
      });
    cursor = match.index + raw.length;
  }
  plain(text.slice(cursor));
  if (whitespace) {
    if (groups.length === 0)
      groups.push({ raw: "", items: [], leadingWhitespace: whitespace });
    else groups.at(-1).trailingWhitespace = whitespace;
  }
  if (ruleTextFromGroups(groups) !== text)
    throw Error("Printed symbol tokenization changed canonical wording");
  return groups;
}

export function ruleTextFromGroups(groups) {
  return groups
    .map(
      (group) =>
        group.leadingWhitespace + group.raw + (group.trailingWhitespace ?? ""),
    )
    .join("");
}

/** Match the normalized 64px glyph geometry used by the frame writer. */
export function frameRuleSymbolSvg(item) {
  const size = item.size,
    unit = 64,
    scale = size / unit;
  if (item.symbol === "action") {
    const arrows = Array.from(
      { length: item.amount },
      (_, i) =>
        `<g transform="translate(${i * 78 + 4} 0)">${actionSymbolSvg(0, 0, unit, false)}</g>`,
    ).join("");
    return `<g data-rule-symbol="action" data-amount="${item.amount}" transform="translate(${item.x} ${item.y - size * 0.82}) scale(${scale})">${arrows}</g>`;
  }
  if (item.symbol === "gridmark")
    return `<g data-rule-symbol="gridmark" data-amount="${item.amount}" transform="translate(${item.x} ${item.y - size * 0.82}) scale(${scale})">${gridmarkSymbolSvg(0, 0, unit, item.amount, item.color, true)}</g>`;
  if (item.symbol === "trash")
    return `<g data-rule-symbol="trash" data-amount="1" transform="translate(${item.x} ${item.y - size * 0.82}) scale(${scale})">${trashSymbolSvg(0, 0, unit)}</g>`;
  throw Error(`Unknown printed rule symbol: ${item.symbol}`);
}
