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

/** A hooked circular arrow distinguishes a subroutine from an action cost. */
export function subroutineSymbolSvg(color) {
  return `<g fill="${color}">
    <path d="M17 17a22 22 0 1 1-2 29" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>
    <path d="M6 49l3-21l20 18Z"/>
  </g>`;
}

export function gridmarkSymbolSvg(x, y, size, amount, outlined = false) {
  if (!(Number.isSafeInteger(amount) && amount >= 0) && amount !== "X")
    throw Error(
      "A printed credit coin requires its complete nonnegative amount or X",
    );
  const symbolSize = size * 0.92;
  const label = String(amount);
  const numberSize = size * Math.min(0.62, 1.03 / label.length);
  const centerX = x + size / 2;
  const centerY = y + size / 2;
  const rim = outlined
    ? `<polygon data-credit-rim="serrated" points="${Array.from(
        { length: 48 },
        (_, index) => {
          const angle = -Math.PI / 2 + (index * Math.PI) / 24;
          const radius = size * (index % 2 === 0 ? 0.49 : 0.455);
          return `${centerX + Math.cos(angle) * radius},${centerY + Math.sin(angle) * radius}`;
        },
      ).join(" ")}" fill="#bdc6cc"/>`
    : "";
  return `<g data-card-symbol="credit" data-credit-style="matte-black" data-amount="${label}">
      ${rim}
      <circle cx="${centerX}" cy="${centerY}" r="${outlined ? size * 0.415 : symbolSize * 0.5}" fill="#141719"/>
      <text x="${centerX}" y="${centerY}" text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-size="${numberSize}" font-weight="700" fill="#f5f5ee">${label}</text>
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
  // Consume the entire fragment as cost words and separators.
  const token =
    /[\s,+]+|\b(?:(?:an?|one|two|eine|zwei|0|X|[1-9]\d*)\s+(?:actions?|Aktion(?:en)?|credits?)|action|Aktion|pay|spend|bezahle|bezahlen|zahle|zahlen|and|und)\b/iuy;
  while (token.lastIndex < text.length) {
    if (!token.test(text)) return false;
  }
  return true;
}

const SELF_TRASH_TYPE_REFERENCES = {
  agenda: "this\\s+agenda|diese\\s+Agenda",
  asset: "this\\s+node|diese\\s+Node",
  ice: "this\\s+(?:piece\\s+of\\s+)?ice|dieses\\s+ICE",
  upgrade: "this\\s+upgrade|dieses\\s+Upgrade",
  operation: "this\\s+operation|diese\\s+Operation",
  program: "this\\s+program|dieses\\s+Programm",
  hardware: "this\\s+hardware|diese\\s+Hardware",
  resource: "this\\s+resource|diese\\s+Ressource",
  event: "this\\s+(?:event|prep)|diese\\s+Prep",
};

/** Recognize costs only, with the canonical source and its optional card type. */
function selfTrashCosts(text, cardTitle, cardType) {
  if (
    cardType !== undefined &&
    !Object.hasOwn(SELF_TRASH_TYPE_REFERENCES, cardType)
  )
    throw Error("Printed self-trash requires a known canonical card type");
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
  const selfReference = `(?:${title}|this\\s+card|diese\\s+Karte${cardType === undefined ? "" : `|${SELF_TRASH_TYPE_REFERENCES[cardType]}`})`;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:trash(?:e)?\\s+${selfReference}(?:\\s+(?:as\\s+(?:a\\s+)?costs?|als\\s+Kosten))?|${selfReference}\\s+als\\s+Kosten\\s+trashen)(?![\\p{L}\\p{N}_])`,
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
    const ownPrefix =
      /(?:\byou\s+may\b|\bdarfst\s+du\b|\bdu\s+darfst\b)([^.:;!?\n]*)$/iu.exec(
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

/** Nonbreaking groups preserve punctuation; type emphasis may select named types. */
export function ruleTextGroups(
  text,
  {
    cardTitle,
    cardType,
    cardTypeReferences = false,
    germanMaintenanceWindowTerms = false,
    germanChrysalidMatrixTerms = false,
    germanRipTerms = false,
    frenchPrintedTerms = false,
    frenchMaintenanceWindowTerms = false,
    frenchLiteralExtraAction = false,
    frenchTraceFormula = false,
    frenchInfinitiveCost = false,
  } = {},
) {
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
  const plain = (value, bold = false) => {
    for (const part of value.match(/\s+|\S+/gu) ?? []) {
      if (/^\s+$/u.test(part)) {
        spaced = true;
        whitespace += part;
      } else
        add({ kind: "text", text: part, raw: part, ...(bold ? { bold } : {}) });
    }
  };
  const pattern =
    /\b(?:spend\s+(?:an?|one|two|[1-9]\d*)\s+actions?|(?:an?|one|two|[1-9]\d*)\s+actions?|(?:eine|zwei|[1-9]\d*)\s+Aktion(?:en)?|(?:0|[1-9]\d*|X)\s+(?:credits?|crédits?))\b|\bAction(?=\s*[:,])/giu;
  const trash = selfTrashCosts(text, cardTitle, cardType);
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
  if (frenchPrintedTerms) {
    for (const match of text.matchAll(
      /(?<=(?:gagnez|gagner|renonce à|consacr[ée]|consacrer|consacrant|dépens[ée]|dépensez|dépensant)[ \u00a0\u202f])(?:une[ \u00a0\u202f]action|deux[ \u00a0\u202f]actions)(?![\p{L}\p{N}_])/giu,
    ))
      if (
        !frenchLiteralExtraAction ||
        !/^[ \u00a0\u202f]+supplémentaire(?![\p{L}\p{N}_])/iu.test(
          text.slice(match.index + match[0].length),
        )
      ) {
        // The bare heading matcher also sees « action : » inside a
        // quantified French cost. Keep only the complete cost span.
        if (frenchMaintenanceWindowTerms) {
          const bareHeading = matches.findIndex(
            (entry) =>
              /^action$/iu.test(entry.raw) &&
              entry.index === match.index + match[0].length - entry.raw.length,
          );
          if (bareHeading >= 0) matches.splice(bareHeading, 1);
        }
        matches.push({ index: match.index, raw: match[0] });
      }
  }
  if (frenchPrintedTerms && frenchInfinitiveCost) {
    for (const match of text.matchAll(/(?<=dépenser[ \u00a0\u202f])une[ \u00a0\u202f]action(?![\p{L}\p{N}_])/giu))
      matches.push({ index: match.index, raw: match[0] });
  }
  const symbolicCostPrefix = frenchPrintedTerms
    ? /(?:^|\n)[ \t]*(?:Corpo[ \u00a0\u202f]*,[ \u00a0\u202f]*)?(?:(?:A|T|\[T\]|\[(?:0|[1-9]\d*|X)\])[ \t]*[,+][ \t]*)*$/u
    : /(?:^|\n)[ \t]*(?:(?:A|T|\[T\]|\[(?:0|[1-9]\d*|X)\])[ \t]*[,+][ \t]*)*$/u;
  matches.push(
    ...[
      ...text.matchAll(
        /\b(?:0|[1-9]\d*|X)(?=\s+(?:allgemein\s+verfügbaren?|unrestricted|weitere[nmrs]?|additional)\s+credits?\b)/giu,
      ),
    ].map((match) => ({
      index: match.index,
      raw: match[0],
      symbol: "gridmark",
    })),
  );
  matches.push(
    ...[...text.matchAll(/\bA(?=\s*[:+,])/gu)]
      .filter((match) => symbolicCostPrefix.test(text.slice(0, match.index)))
      .map((match) => ({ index: match.index, raw: match[0] })),
  );
  matches.push(
    ...[...text.matchAll(/\bT(?=\s*[:+,])|\[T\](?=\s*[:+,])/gu)]
      .filter((match) => symbolicCostPrefix.test(text.slice(0, match.index)))
      .map((match) => ({ index: match.index, raw: match[0], symbol: "trash" })),
  );
  matches.push(
    ...[...text.matchAll(/\[(?:0|[1-9]\d*|X)\]/gu)].map((match) => ({
      index: match.index,
      raw: match[0],
      symbol: "gridmark",
    })),
  );
  matches.push(
    ...[...text.matchAll(/→|->|\[Subroutine\]|\*/gu)]
      .filter((match) => /(?:^|\n)[ \t]*$/u.test(text.slice(0, match.index)))
      .map((match) => ({
        index: match.index,
        raw: match[0],
        symbol: "subroutine",
      })),
  );
  matches.push(
    ...[...text.matchAll(/(?<=["„“«])(?:\*|\[Subroutine\]|→|->)/gu)].map(
      (match) => ({
        index: match.index,
        raw: match[0],
        symbol: "subroutine",
        reference: true,
      }),
    ),
  );
  if (frenchPrintedTerms) {
    for (const match of text.matchAll(
      /(?<=«[ \u00a0\u202f]+)(?:\*|\[Subroutine\]|→|->)/gu,
    )) {
      matches.push({
        index: match.index,
        raw: match[0],
        symbol: "subroutine",
        reference: true,
      });
    }
  }
  // Emphasize declared mechanic counters, subtype references and numeric Trace.
  // Ordinary prose, generic counters, amounts and card self-names stay plain.
  const ownNames =
    cardTitle === undefined
      ? []
      : [
          ...text.matchAll(
            new RegExp(cardTitle.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "gu"),
          ),
        ];
  const emphasis =
    /\b(?:code[ -]gates?|walls?|sentr(?:y|ies)|stealth|noisy|icebreakers?|virus(?:es)?|viren|killers?|worms?|fracters?|decoders?|detection|connections?)\b|\bTrace(?=\s+(?:\d|X\b))|(?<![\p{L}\p{N}_])(?:Überlastung|Wartung|Reparatur|Overload|Maintenance|Repair|Surcharge|Réparation)(?=\s*:)/giu;
  const mechanicCounters =
    /(?<![\p{L}\p{N}_])(?:(?:Verschleiß|Überlastungs|Wiederaufbau|Chaos-Virus)marker(?:n|s)?|(?:wear|overload|rebuild|Chaos\s+virus)\s+counters?|marqueurs?\s+de\s+tension|pions?\s+Surcharge)(?![\p{L}\p{N}_])/giu;
  const overlaps = (a, b) =>
    a.index < b.index + b.raw.length && a.index + a.raw.length > b.index;
  const costKeyword =
    /^(?:Überlastung|Wartung|Reparatur|Overload|Maintenance|Repair|Surcharge|Réparation)$/iu;
  const typePatterns = {
    ice: "ice",
    icebreaker: "icebreakern",
    agenda: "agendas?|agenden",
    node: "nodes?",
    upgrade: "upgrades?",
    daemon: "daemons?",
    region: "region(?:s|en)?",
  };
  const frenchTypes = {
    ice: "glaces?",
    icebreaker: "brise[ ‑-]glaces?",
    agenda: "agendas?",
    node: "nodes?|n[œo]uds?|noeuds?",
    upgrade: "mises?\\s+à\\s+niveau|améliorations?|extensions?",
    daemon: "démons?",
    region: "régions?",
  };
  const fullWords = (alternatives) =>
    new RegExp(
      `(?<![\\p{L}\\p{N}_])(?:${alternatives.join("|")})(?![\\p{L}\\p{N}_])`,
      "giu",
    );
  const frenchSubtypes = fullWords([
    "portes?\\s+de\\s+code",
    "murs?",
    "barrières?",
    "sentinelles?",
    "furtivité",
    "brise[ ‑-]glaces?\\s+bruyant(?:e?s?)?",
    "bruyant(?:e?s?)?",
    "tueurs?",
    "fracteurs?",
    "décodeurs?",
    "détection",
    "contacts?",
  ]); // « vers » ordinarily means “towards”; do not guess in prose.
  const selectedTypes =
    cardTypeReferences === true
      ? Object.keys(typePatterns)
      : cardTypeReferences === false
        ? []
        : cardTypeReferences;
  if (
    !Array.isArray(selectedTypes) ||
    selectedTypes.some((type) => !Object.hasOwn(typePatterns, type))
  )
    throw Error("Printed card type references require known type names");
  const referencedTypes = selectedTypes.length
    ? [
        ...text.matchAll(
          new RegExp(
            `\\b(?:${selectedTypes.map((type) => typePatterns[type]).join("|")})\\b`,
            "giu",
          ),
        ),
      ]
    : [];
  const germanTerms =
    /\b(?:ICE-Brecher(?:n|s)?|Mauern?|Code-Tor(?:e|en|s)?|Wächter(?:n|s)?|Datenknoten(?:s)?|Vorbereitung(?:en)?)\b|\bAufspüren(?=\s+(?:\d|X\b))/giu;
  const chrysalidTerms =
    /(?<![\p{L}\p{N}_])(?:Tarnung|Auffällig|Kontakt(?:e|en|s)?|Icebreakern)(?![\p{L}\p{N}_])/giu;
  const ripTerms =
    /(?<![\p{L}\p{N}_])(?:Tarnung|Auffällig(?:e[nmrs]?)?|Killern)(?![\p{L}\p{N}_])/giu;
  const frenchMaintenanceWindowCounters =
    /(?<![\p{L}\p{N}_])pions?\s+(?:Reconstruction|Avancement|Virus\s+Chaos)(?![\p{L}\p{N}_])/giu;
  const emphasisMatches = [
    ...text.matchAll(mechanicCounters),
    ...(frenchPrintedTerms && frenchMaintenanceWindowTerms
      ? text.matchAll(frenchMaintenanceWindowCounters)
      : []),
    ...text.matchAll(emphasis),
    ...(germanMaintenanceWindowTerms ? text.matchAll(germanTerms) : []),
    ...(germanChrysalidMatrixTerms ? text.matchAll(chrysalidTerms) : []),
    ...(germanRipTerms ? text.matchAll(ripTerms) : []),
    ...referencedTypes,
    ...(frenchPrintedTerms
      ? [
          ...text.matchAll(frenchSubtypes),
          ...(frenchTraceFormula ? text.matchAll(/(?<=lancez une )Trace(?=\s+de force)/giu) : []),
          ...text.matchAll(/(?<=(?:utiliser de |utilise un |effacer ce |utiliser le ))vers?(?![\p{L}\p{N}_])/giu),
          ...(selectedTypes.length
            ? text.matchAll(
                fullWords(selectedTypes.map((type) => frenchTypes[type])),
              )
            : []),
        ]
      : []),
  ]
    .map((match) => ({ index: match.index, raw: match[0], bold: true }))
    .sort((a, b) => b.raw.length - a.raw.length || a.index - b.index);
  // A full defined name owns its span, including an embedded subtype such as
  // "virus" in "Chaos virus counter". Never emit overlapping text tokens.
  for (const match of emphasisMatches) {
    if (
      (!costKeyword.test(match.raw) ||
        /(?:^|\n)[ \t]*(?:•[ \t]*)?$/u.test(text.slice(0, match.index))) &&
      !matches.some((other) => overlaps(match, other)) &&
      !ownNames.some((other) =>
        overlaps(match, { index: other.index, raw: other[0] }),
      )
    )
      matches.push(match);
  }
  matches.sort((a, b) => a.index - b.index);
  let cursor = 0;
  for (const match of matches) {
    const raw = match.raw;
    plain(text.slice(cursor, match.index));
    if (match.bold) {
      plain(raw, true);
      cursor = match.index + raw.length;
      continue;
    }
    if (match.symbol === "trash" || match.symbol === "subroutine") {
      add({
        kind: "symbol",
        symbol: match.symbol,
        amount: 1,
        raw,
        ...(match.reference ? { reference: true } : {}),
      });
      // Imported *Trace has no source whitespace, but its hooked marker still
      // owns the same separate column as [Subroutine] and arrow markers.
      if (match.symbol === "subroutine" && !match.reference) spaced = true;
      cursor = match.index + raw.length;
      continue;
    }
    const isCredit =
      match.symbol === "gridmark" || /(?:credits?|crédits?)$/iu.test(raw);
    const count = /\d+/u.exec(raw)?.[0];
    const amount =
      isCredit && (/^X(?:\s|$)/iu.test(raw) || raw === "[X]")
        ? "X"
        : count
          ? Number(count)
          : /\b(two|zwei)\b/iu.test(raw) ||
              (frenchPrintedTerms && /^deux[ \u00a0\u202f]/iu.test(raw))
            ? 2
            : 1;
    if (
      amount !== "X" &&
      (!Number.isSafeInteger(amount) || amount < (isCredit ? 0 : 1))
    )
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

export function regionRuleNote(subtypes, rulesText, id) {
  if (!Array.isArray(subtypes)) throw Error(`Missing source subtypes: ${id}`);
  if (!subtypes.includes("region")) return undefined;
  const paragraphs = rulesText.split(/\n\s*\n/u);
  const text = paragraphs.at(-1);
  if (
    paragraphs.length < 2 ||
    !/^(?:Installiere Regionen|Rezze eine Region|Rez a region)\b/u.test(text)
  )
    throw Error(`Missing separate standard Region rules: ${id}`);
  return { kind: "region", text };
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
    return `<g data-rule-symbol="gridmark" data-amount="${item.amount}" transform="translate(${item.x} ${item.y - size * 0.82}) scale(${scale})">${gridmarkSymbolSvg(0, 0, unit, item.amount, true)}</g>`;
  if (item.symbol === "trash")
    return `<g data-rule-symbol="trash" data-amount="1" transform="translate(${item.x} ${item.y - size * 0.82}) scale(${scale})">${trashSymbolSvg(0, 0, unit)}</g>`;
  if (item.symbol === "subroutine")
    return `<g data-rule-symbol="subroutine"${item.reference ? ' data-rule-reference="true"' : ""} transform="translate(${item.x} ${item.y - size * 0.82}) scale(${scale})">${subroutineSymbolSvg(item.color)}</g>`;
  throw Error(`Unknown printed rule symbol: ${item.symbol}`);
}
