import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  ruleTextGroups,
  ruleTextFromGroups,
  frameRuleSymbolSvg,
  trashSymbolSvg,
  regionRuleNote,
} from "./card-rule-symbols.mjs";
import {
  cardSvg,
  templateCard,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";

const symbols = (text, options) =>
  ruleTextGroups(text, options)
    .flatMap((g) => g.items)
    .filter((i) => i.kind === "symbol")
    .map((i) => ({ symbol: i.symbol, amount: i.amount }));

test("legacy program self-trash and mixed costs print every cost in either order", () => {
  for (const [text, expected] of [
    ["[T]: Prevent damage.", [{ symbol: "trash", amount: 1 }]],
    ["A, [T]: Prevent damage.", [{ symbol: "action", amount: 1 }, { symbol: "trash", amount: 1 }]],
    ["[T], A: Prevent damage.", [{ symbol: "trash", amount: 1 }, { symbol: "action", amount: 1 }]],
    ["[1], A: Choose an ICE type.", [{ symbol: "gridmark", amount: 1 }, { symbol: "action", amount: 1 }]],
    ["A + [2] + [T]: Install a program.", [{ symbol: "action", amount: 1 }, { symbol: "gridmark", amount: 2 }, { symbol: "trash", amount: 1 }]],
  ]) {
    const options = { cardType: "program", cardTitle: "Program" };
    assert.deepEqual(symbols(text, options), expected);
    assert.equal(ruleTextFromGroups(ruleTextGroups(text, options)), text);
  }
});

test("letters and quoted legacy cost references remain ordinary body text", () => {
  for (const text of ["The token [T]: is mentioned here.", 'A reference to "[T]: Prevent damage." is not a cost.', "Choose plan A, then inspect T: again."])
    assert.deepEqual(symbols(text), []);
});

test("qualified credit costs keep their payment restriction and use a credit glyph", () => {
  for (const text of ["Bezahle 2 allgemein verfügbare Credits für 1 ICE.", "Pay 2 unrestricted credits to move 1 ice."]) {
    assert.deepEqual(symbols(text), [{ symbol: "gridmark", amount: 2 }]);
    assert.equal(ruleTextFromGroups(ruleTextGroups(text)), text);
  }
  assert.deepEqual(symbols("Pay X unrestricted credits."), [{ symbol: "gridmark", amount: "X" }]);
});

test("Security Pays prints both credit gains as coins and preserves its ICE threshold", () => {
  for (const locale of ["de", "en"]) {
    const { text } = canonicalSample("mw_c690_security-pays", locale);
    const groups = ruleTextGroups(text);
    assert.deepEqual(symbols(text), [
      { symbol: "gridmark", amount: 2 },
      { symbol: "gridmark", amount: 4 },
    ]);
    assert.equal(ruleTextFromGroups(groups), text);
    const items = groups.flatMap((group) => group.items);
    assert.ok(items.some((item) => item.kind === "text" && item.text === "1"));
    assert.ok(items.some((item) => item.kind === "text" &&
      item.text === (locale === "de" ? "stattdessen" : "instead.")));
  }
});

test("RIP emphasizes German stealth, noisy and inflected killer references only in German rules", () => {
  const text = "Tarnung, Auffällige Icebreaker und Killern. Tarnungsfeld, Killernetz.";
  const bold = (options) =>
    ruleTextGroups(text, options)
      .flatMap((group) => group.items)
      .filter((item) => item.bold)
      .map((item) => item.text);
  assert.deepEqual(bold({ germanRipTerms: true }), [
    "Tarnung",
    "Auffällige",
    "Icebreaker",
    "Killern",
  ]);
  assert.deepEqual(bold({}), ["Icebreaker"]);
});

test("Region reminders require both the structured subtype and a separate canonical paragraph", () => {
  const note = "Rez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.";
  const text = `Move ice.\n\n${note}`;
  assert.deepEqual(regionRuleNote(["region"], text, "region-fixture"), { kind: "region", text: note });
  assert.equal(regionRuleNote([], text, "upgrade-fixture"), undefined);
  assert.throws(() => regionRuleNote(["region"], "Move ice.", "invalid-region"), /Missing separate standard Region rules/);
});
test("Chrysalid Matrix emphasizes German subtype references only in its German printing", () => {
  const text =
    "Kontakt, Kontakte, Icebreakern, Auffällig und Tarnung. Kontaktstelle und Tarnungsfeld.";
  const bold = (options) =>
    ruleTextGroups(text, options)
      .flatMap((group) => group.items)
      .filter((item) => item.bold)
      .map((item) => item.text);
  assert.deepEqual(bold({ germanChrysalidMatrixTerms: true }), [
    "Kontakt",
    "Kontakte",
    "Icebreakern",
    "Auffällig",
    "Tarnung",
  ]);
  assert.deepEqual(bold({}), []);
});

test("overload and restoration headings are bold without emphasizing maintenance prose", () => {
  const text =
    "• Überlastung: Trace 4.\n\nWartung: 1 Aktion + 2 Credits.\n\nVersetze Argus in Wartung: Führe den Effekt aus.";
  const groups = ruleTextGroups(text);
  assert.equal(ruleTextFromGroups(groups), text);
  const words = groups
    .flatMap((group) => group.items)
    .filter((item) => item.kind === "text");
  assert.equal(
    words.filter(
      (item) => item.text.replace(/:$/u, "") === "Wartung" && item.bold,
    ).length,
    1,
  );
  assert.equal(
    words.filter(
      (item) => item.text.replace(/:$/u, "") === "Wartung" && !item.bold,
    ).length,
    1,
  );
  assert.deepEqual(
    symbols("Maintenance : 1 action + 2 crédits : Retirez le pion."),
    [
      { symbol: "action", amount: 1 },
      { symbol: "gridmark", amount: 2 },
    ],
  );
});

test("wear repair headings use the same emphasis without marking repair prose", () => {
  for (const heading of ["Reparatur", "Repair", "Réparation"]) {
    const text = `${heading}: 1 action + 1 credit.\n\nNormal ${heading}: no extra effect.`;
    const groups = ruleTextGroups(text);
    assert.equal(ruleTextFromGroups(groups), text);
    const occurrences = groups
      .flatMap((group) => group.items)
      .filter(
        (item) =>
          item.kind === "text" && item.text.replace(/:$/u, "") === heading,
      );
    assert.equal(occurrences.filter((item) => item.bold).length, 1);
    assert.equal(occurrences.filter((item) => !item.bold).length, 1);
  }
});

test("defined counter names are bold in effects, including plural and inflected forms", () => {
  for (const [text, expected] of [
    [
      "Lege 1 Verschleißmarker auf das ICE. Reparatur entfernt alle Verschleißmarker und hilft bei 3 Verschleißmarkern. Entferne den Überlastungsmarker; die Zahl des Überlastungsmarkers bleibt sichtbar.",
      "Verschleißmarker Verschleißmarker Verschleißmarkern Überlastungsmarker Überlastungsmarkers",
    ],
    [
      "Put 1 wear counter here. Remove 2 wear counters and 1 overload counter. Other overload counters remain.",
      "wear counter wear counters overload counter overload counters",
    ],
    [
      "Placez 1 marqueur de tension. Retirez 2 marqueurs de tension et 1 pion Surcharge. Les pions Surcharge restent.",
      "marqueur de tension marqueurs de tension pion Surcharge pions Surcharge",
    ],
    [
      "Lege 3 Wiederaufbaumarker auf diese Agenda. Entferne 1 Wiederaufbaumarker; mit 2 Wiederaufbaumarkern bleibt die Quelle dieselbe.",
      "Wiederaufbaumarker Wiederaufbaumarker Wiederaufbaumarkern",
    ],
    [
      "Put 3 rebuild counters here. Remove 1 rebuild counter.",
      "rebuild counters rebuild counter",
    ],
    [
      "Lege 1 Chaos-Virusmarker auf die Korp. Mit 2 Chaos-Virusmarkern zahlt sie mehr; Chaos-Virusmarker bleiben Virusmarker.",
      "Chaos-Virusmarker Chaos-Virusmarkern Chaos-Virusmarker",
    ],
    [
      "Put 1 Chaos virus counter on the Corp. Remove pairs of Chaos virus counters. A virus remains a virus.",
      "Chaos virus counter Chaos virus counters virus virus",
    ],
  ]) {
    const groups = ruleTextGroups(text);
    const highlighted = groups
      .flatMap((group) => group.items)
      .filter((item) => item.kind === "text" && item.bold)
      .map((item) => item.text)
      .join(" ");
    assert.equal(highlighted, expected);
    assert.equal(ruleTextFromGroups(groups), text);
  }
});

test("counter emphasis preserves generic prose, whole-word boundaries and source names", () => {
  for (const [text, options] of [
    [
      "1 Marker, 2 counters; Verschleißmarkeranzahl, Überlastungsmarkernummer, Wiederaufbaumarkeranzahl, wear countersign and rebuild countersign.",
      {},
    ],
    [
      "Verschleißmarker erhält 1 Verschleißmarker.",
      { cardTitle: "Verschleißmarker" },
    ],
  ]) {
    const groups = ruleTextGroups(text, options);
    assert.equal(
      groups.flatMap((group) => group.items).some((item) => item.bold),
      false,
    );
    assert.equal(ruleTextFromGroups(groups), text);
  }
});

test("DE/EN activation costs use the same existing action and credit symbols", () => {
  assert.deepEqual(symbols("Eine Aktion, 2 Credits: Ziehe 3 Karten."), [
    { symbol: "action", amount: 1 },
    { symbol: "gridmark", amount: 2 },
  ]);
  assert.deepEqual(symbols("Spend an action and 2 credits: Draw 3 cards."), [
    { symbol: "action", amount: 1 },
    { symbol: "gridmark", amount: 2 },
  ]);
  assert.deepEqual(
    symbols("Action, remove 1 rebuild counter: Install a card."),
    [{ symbol: "action", amount: 1 }],
  );
});
test("several actions, single credits and zero prices keep their actual amounts", () => {
  assert.deepEqual(
    symbols("Spend 2 actions and 1 credit. Minimum cost: 0 credits."),
    [
      { symbol: "action", amount: 2 },
      { symbol: "gridmark", amount: 1 },
      { symbol: "gridmark", amount: 0 },
    ],
  );
});
test("canonical words and punctuation remain recoverable, with no orphan bracket group", () => {
  const text = "Reparatur: 1 Aktion und (2 Credits); +3 Stärke für diesen Run.";
  const groups = ruleTextGroups(text);
  assert.equal(ruleTextFromGroups(groups), text);
  assert.ok(groups.some((g) => g.raw === "(2 Credits);"));
});
test("prose retains its verb and an unquantified action remains prose", () => {
  const groups = ruleTextGroups(
      "You may spend an action to draw. After that action, stop.",
    ),
    items = groups.flatMap((g) => g.items);
  assert.ok(items.some((i) => i.kind === "text" && i.text === "spend"));
  assert.ok(
    groups.some(
      (g) => g.raw === "action," && g.items.every((i) => i.kind === "text"),
    ),
  );
  assert.deepEqual(
    items
      .filter((i) => i.kind === "symbol")
      .map(({ symbol, amount }) => [symbol, amount]),
    [["action", 1]],
  );
});
test("credit numbers use white ink on a black coin on the dark Runner rules panel", () => {
  const svg = frameRuleSymbolSvg({
    symbol: "gridmark",
    amount: 12,
    x: 100,
    y: 200,
    size: 24,
    color: "#c4e7ac",
  });
  assert.match(svg, /fill="#141719"/);
  assert.match(svg, /data-credit-rim="serrated"/);
  assert.match(svg, /fill="#bdc6cc"/);
  assert.match(svg, /fill="#f5f5ee"/);
  assert.match(svg, />12<\/text>/);
});

// Read the actual literal DE/EN texts and unadorned titles of these CardSpecs.
function canonicalSample(filename, locale, setId = "maintenance-window") {
  const source = readFileSync(
    new URL(
      `../../packages/cards/src/specs/${setId}/${filename}.card-spec.ts`,
      import.meta.url,
    ),
    "utf8",
  );
  const localizations = source.indexOf("localizations:");
  assert.notEqual(localizations, -1, filename);
  const section = locale === "de"
    ? /^([ \t]*)de:\s*\{([\s\S]*?)^\1\},?/mu.exec(source.slice(localizations))?.[2]
    : source.slice(0, localizations);
  assert.ok(section, `Missing canonical ${locale}/${filename}`);
  const literal = (name, from = section) => {
    const match = new RegExp(
      `\\b${name}:\\s*("(?:\\\\.|[^"\\\\])*")`,
      "u",
    ).exec(from);
    assert.ok(match, `Missing canonical ${locale}/${filename}/${name}`);
    return JSON.parse(match[1]);
  };
  return {
    cardTitle: literal("title"),
    cardType: literal("cardType", source),
    text: literal("rulesText"),
  };
}

function assertRawRoundTrip(text, groups) {
  assert.equal(ruleTextFromGroups(groups), text);
}

test("RIP separates both Underworld options from their shared consequence and prints the three Region notes", () => {
  for (const locale of ["de", "en"]) {
    const sample = (name) =>
      canonicalSample(name, locale, "repeat-intrusion-patterns").text;
    const choices = sample("rip_c056_underworld-resources").split("\n");
    assert.equal(choices.length, 4);
    assert.deepEqual(choices.map((line) => line.startsWith("• ")), [
      false, true, true, false,
    ]);
    assert.match(choices[3], /2 (?:Punkte schlechte Publicity|Bad Publicity points)/u);
    for (const name of [
      "rip_c073_long-island-city-grid",
      "rip_c074_roanoke-city-grid",
      "rip_c076_shanghai-city-grid",
    ]) {
      const text = sample(name);
      const note = regionRuleNote(["region"], text, name);
      assert.equal(note.kind, "region");
      assert.equal(note.text, text.split("\n\n").at(-1));
    }
  }
});

test("Nemesis prints separate choices, a credit coin and bold wear and trace terms in DE/EN", () => {
  for (const [locale, marker, trace] of [
    ["de", "Verschleißmarker", "Aufspüren"],
    ["en", "wear counter", "Trace"],
  ]) {
    const { text, cardType, cardTitle } = canonicalSample(
      "mw_c36_thanks-for-stopping-by",
      locale,
    );
    const options = { cardType, cardTitle, germanMaintenanceWindowTerms: locale === "de" };
    const parts = text.split(/\n\s*\n/u);
    assert.equal(parts.length, 3);
    const [condition, loss, attempt] = parts;
    assert.match(loss, /^• /u);
    assert.ok(attempt.startsWith(`• ${trace} 3`));
    assert.deepEqual(symbols(loss, options), [{ symbol: "gridmark", amount: 2 }]);
    const bold = (paragraph) => ruleTextGroups(paragraph, options)
      .flatMap((group) => group.items)
      .filter((item) => item.bold)
      .map((item) => item.text)
      .join(" ");
    assert.equal(bold(condition), marker);
    assert.equal(bold(attempt), trace);
    assertRawRoundTrip(text, ruleTextGroups(text, options));
  }
});

test("Restoration Blueprint highlights only its rebuild counters and eligible card types in DE/EN", () => {
  for (const locale of ["de", "en"]) {
    const { text, cardTitle, cardType } = canonicalSample(
      "mw_c04_restoration-blueprint",
      locale,
    );
    const groups = ruleTextGroups(text, {
      cardTitle,
      cardType,
      cardTypeReferences: ["node", "upgrade"],
      germanMaintenanceWindowTerms: locale === "de",
    });
    const items = groups.flatMap((group) => group.items);
    assert.equal(
      items
        .filter((item) => item.bold)
        .map((item) => item.text)
        .join(" "),
      locale === "de"
        ? "Wiederaufbaumarker Wiederaufbaumarker Datenknoten Upgrade"
        : "rebuild counters rebuild counter node upgrade",
    );
    assert.deepEqual(
      text
        .split(/\n\s*\n/u)
        .flatMap((paragraph) => symbols(paragraph, { cardTitle, cardType })),
      [{ symbol: "action", amount: 1 }],
    );
    assertRawRoundTrip(text, groups);
  }
});

test("selective type emphasis preserves the full upgrade type vocabulary and rejects unknown types", () => {
  const text =
    "ICE, Agenda, Agenden, Node, Nodes, Upgrade, Upgrades, Daemon, Daemons, Region, Regionen, Icebreakern.";
  const groups = ruleTextGroups(text, { cardTypeReferences: true });
  assert.equal(
    groups.flatMap((group) => group.items).filter((item) => item.bold).length,
    12,
  );
  assertRawRoundTrip(text, groups);
  assert.throws(
    () => ruleTextGroups(text, { cardTypeReferences: ["unknown"] }),
    /known type names/u,
  );
});

for (const locale of ["de", "en"]) {
  for (const [filename, credits] of [
    ["mw_r07_faultline", 0],
    ["mw_r16_phantom-transmitter", 0],
    ["mw_r22_alibi-contact", 0],
  ]) {
    test(`${locale}/${filename}: only its explicit self-trash cost becomes a bin`, () => {
      const { text, cardTitle, cardType } = canonicalSample(filename, locale);
      const groups = ruleTextGroups(text, { cardTitle, cardType });
      const items = groups.flatMap((group) => group.items);
      assert.equal(items.filter((item) => item.symbol === "trash").length, 1);
      assert.equal(
        items.filter((item) => item.symbol === "gridmark").length,
        credits,
      );
      assertRawRoundTrip(text, groups);
    });
  }
  for (const filename of [
    "mw_c08_mongoose",
    "mw_c15_millipede",
    "mw_c16_reserve-substation",
    "mw_c30_forced-divestment",
    "mw_c24_integrity-anchor",
    "mw_c21_pressure-valve",
  ]) {
    test(`${locale}/${filename}: only an explicit self-trash cost creates a bin`, () => {
      const { text, cardTitle, cardType } = canonicalSample(filename, locale);
      const groups = ruleTextGroups(text, { cardTitle, cardType });
      assert.equal(
        groups
          .flatMap((group) => group.items)
          .filter((item) => item.symbol === "trash").length,
        0,
      );
      assertRawRoundTrip(text, groups);
    });
  }
  test(`${locale}: native frame and inline costs use the same existing bin geometry`, () => {
    const { text, cardTitle, cardType } = canonicalSample(
      "mw_r07_faultline",
      locale,
    );
    const cost = ruleTextGroups(text, { cardTitle, cardType })
      .flatMap((group) => group.items)
      .find((item) => item.symbol === "trash");
    const item = { ...cost, x: 60, y: 600, size: 24 };
    const svg = cardSvg(
      {
        ...templateCard("upgrade"),
        title: cardTitle,
        trash: 3,
        paragraphs: [text],
      },
      {
        titleFont: 40,
        typeFont: 24,
        ruleFont: 24,
        lines: [{ y: 600, items: [item] }],
      },
      { illustration: "placeholder" },
    );
    assert.ok(svg.includes(frameRuleSymbolSvg(item)));
    assert.ok(svg.includes(trashSymbolSvg(633, 926, 70, { value: 3 })));
    assert.equal([...svg.matchAll(/data-card-symbol="trash"/gu)].length, 2);
    assert.match(svg, />3<\/text>/);
  });
}

test("mixed costs preserve amounts, punctuation and exact literal card-title binding", () => {
  const text =
    "2 actions, pay 12 credits and trash A+B (v2): Draw 3 cards; then gain 0 credits.";
  const options = { cardTitle: "A+B (v2)" };
  assert.deepEqual(symbols(text, options), [
    { symbol: "action", amount: 2 },
    { symbol: "gridmark", amount: 12 },
    { symbol: "trash", amount: 1 },
    { symbol: "gridmark", amount: 0 },
  ]);
  assertRawRoundTrip(text, ruleTextGroups(text, options));
  assert.equal(symbols("Trash Faultline:").length, 0);
  assert.equal(
    symbols("Trash Faultline:", { cardTitle: "Master Key" }).length,
    0,
  );
});

test("self-trash can precede another explicit action or credit cost", () => {
  for (const [text, cardTitle, other] of [
    [
      "Trash Faultline and spend an action: Draw 3 cards.",
      "Faultline",
      { symbol: "action", amount: 1 },
    ],
    [
      "Trashe Bruchlinie und bezahle 2 Credits: Ziehe 3 Karten.",
      "Bruchlinie",
      { symbol: "gridmark", amount: 2 },
    ],
  ]) {
    assert.deepEqual(symbols(text, { cardTitle }), [
      { symbol: "trash", amount: 1 },
      other,
    ]);
    assertRawRoundTrip(text, ruleTextGroups(text, { cardTitle }));
  }
});

test("typed and generic self references preserve real DE/EN trash costs", () => {
  for (const [text, cardType] of [
    ["You may trash this resource as a cost: Draw 2 cards.", "resource"],
    [
      "Du darfst diese Ressource als Kosten trashen: Ziehe 2 Karten.",
      "resource",
    ],
    ["Trash this program and pay 2 credits: Draw a card.", "program"],
    ["Trashe dieses Programm: Ziehe eine Karte.", "program"],
    ["Trash this card: Draw a card.", undefined],
    ["Trashe diese Karte: Ziehe eine Karte.", undefined],
  ]) {
    const options = { cardTitle: "Source", cardType };
    const groups = ruleTextGroups(text, options);
    assert.equal(
      groups
        .flatMap((group) => group.items)
        .filter((item) => item.symbol === "trash").length,
      1,
      text,
    );
    assertRawRoundTrip(text, groups);
  }
});

test("typed self-trash requires a matching source type and an actual cost", () => {
  for (const [text, options] of [
    ["You may trash this resource as a cost: Draw a card.", {}],
    [
      "You may trash this resource as a cost: Draw a card.",
      { cardType: "resource" },
    ],
    [
      "You may trash this resource as a cost: Draw a card.",
      { cardTitle: "Source" },
    ],
    [
      "You may trash this resource as a cost: Draw a card.",
      { cardTitle: "Source", cardType: "program" },
    ],
    ...[
      "You may trash another resource as a cost: Draw a card.",
      "You may trash a resource as a cost: Draw a card.",
      "Action: Trash this resource.",
      "At the end of the run, trash this resource.",
      "You may force the Runner to trash this resource as a cost: Draw a card.",
      "Eine Aktion: Trashe diese Ressource.",
      "Du darfst eine Ressource als Kosten trashen: Ziehe eine Karte.",
    ].map((text) => [text, { cardTitle: "Source", cardType: "resource" }]),
  ]) {
    const groups = ruleTextGroups(text, options);
    assert.equal(
      groups
        .flatMap((group) => group.items)
        .some((item) => item.symbol === "trash"),
      false,
    );
    assertRawRoundTrip(text, groups);
  }
  assert.throws(
    () =>
      ruleTextGroups("Trash this resource:", {
        cardTitle: "Source",
        cardType: "unknown",
      }),
    /known canonical card type/u,
  );
});

test("mentioning the source title does not certify a trash cost", () => {
  for (const [text, cardTitle] of [
    ["Action: Trash Faultline.", "Faultline"],
    ["At the end of the run, trash Faultline.", "Faultline"],
    ["Draw a card, then trash Faultline: Gain 1 credit.", "Faultline"],
    ["Do not trash Faultline: Keep it installed.", "Faultline"],
    [
      "The Runner may trash Integrity Anchor as costs: Gain 1 credit.",
      "Integrity Anchor",
    ],
    [
      "You may force the Runner to trash Faultline as a cost: Draw a card.",
      "Faultline",
    ],
    ["Nach dem Run musst du Bruchlinie trashen.", "Bruchlinie"],
    ["Eine Aktion: Trashe Bruchlinie.", "Bruchlinie"],
  ]) {
    const groups = ruleTextGroups(text, { cardTitle });
    assert.equal(
      groups
        .flatMap((group) => group.items)
        .filter((item) => item.symbol === "trash").length,
      0,
      text,
    );
    assertRawRoundTrip(text, groups);
  }
});

test("raw reconstruction preserves whitespace as well as Unicode, numbers and punctuation", () => {
  for (const text of [
    "",
    "  \n\t",
    "\n\tTrashe Bruchlinie:  Das ICE erhält −3 Stärke; 0 Credits.\n",
  ]) {
    assertRawRoundTrip(text, ruleTextGroups(text, { cardTitle: "Bruchlinie" }));
  }
});

test("French printed terminology is explicit, Unicode-bounded and scoped to selected types", () => {
  const options = {
    frenchPrintedTerms: true,
    cardTypeReferences: ["node", "upgrade"],
    cardTitle: "Mur de l’Aube",
  };
  const input =
    "Mur de l’Aube : portes de code, murs, nœuds, mises à niveau et pions Virus. démurs, anciens nœudsliés, tags et pions.";
  const bold = ruleTextGroups(input, options)
    .flatMap((g) => g.items)
    .filter((i) => i.bold)
    .map((i) => i.raw);
  assert.deepEqual(bold, [
    "portes",
    "de",
    "code",
    "murs",
    "nœuds",
    "mises",
    "à",
    "niveau",
    "Virus",
  ]);
  assert.equal(ruleTextFromGroups(ruleTextGroups(input, options)), input);
  assert.deepEqual(
    ruleTextGroups("portes de code, mises à niveau")
      .flatMap((g) => g.items)
      .filter((i) => i.bold),
    [],
  );
  for (const text of [
    "Lose 2 credits to trash a Node.",
    "Brich eine ICE-Subroutine.",
  ]) {
    assert.deepEqual(
      ruleTextGroups(text, { frenchPrintedTerms: false }),
      ruleTextGroups(text),
    );
  }
});

test("French action quantifiers and spaced inline routine keep their exact source", () => {
  for (const [text, expected] of [
    ["Gagnez deux actions. Puis piochez.", [{ symbol: "action", amount: 2 }]],
    ["Gagnez\u202fune\u202faction.", [{ symbol: "action", amount: 1 }]],
    ["Terminez l’action, puis choisissez une action.", []],
    [
      "Avant de consacrer une action à payer [2].",
      [{ symbol: "action", amount: 1 }, { symbol: "gridmark", amount: 2 }],
    ],
    [
      "Traitez « [Subroutine] Terminez le piratage. »",
      [{ symbol: "subroutine", amount: 1 }],
    ],
    [
      "Traitez «\u202f[Subroutine] Terminez le piratage. »",
      [{ symbol: "subroutine", amount: 1 }],
    ],
  ]) {
    const groups = ruleTextGroups(text, { frenchPrintedTerms: true });
    assert.equal(ruleTextFromGroups(groups), text);
    assert.deepEqual(symbols(text, { frenchPrintedTerms: true }), expected);
    if (text.includes("[Subroutine]")) {
      assert.equal(
        groups.flatMap((g) => g.items).find((i) => i.kind === "symbol")
          .reference,
        true,
      );
      assert.deepEqual(symbols(text), []);
    }
  }
});

test("French ICE prints the complete qualified noisy icebreaker, but not a generic mention", () => {
  const groups = ruleTextGroups("Un brise-glace et un brise-glace bruyant.", {frenchPrintedTerms:true});
  assert.deepEqual(groups.flatMap(g=>g.items).filter(i=>i.bold).map(i=>i.raw), ["brise-glace", "bruyant"]);
});

test("French side-prefixed costs and card-scoped extra-action wording", () => {
  const role = "Corpo, A, [1] : Retirez un pion Service.";
  const opts = { frenchPrintedTerms: true };
  assert.deepEqual(symbols(role, opts), [{symbol:"action",amount:1},{symbol:"gridmark",amount:1}]);
  assert.deepEqual(symbols(role), [{symbol:"gridmark",amount:1}]);
  assert.deepEqual(symbols("Effacez un Contact, T : Prévenez le dégât.", opts), []);
  const extra = "À chacun de vos tours, gagnez une action supplémentaire.";
  assert.deepEqual(symbols(extra, {...opts, frenchLiteralExtraAction:true}), []);
  assert.equal(ruleTextFromGroups(ruleTextGroups(extra, {...opts, frenchLiteralExtraAction:true})),extra);
});

test("Only a bound French printed formula emphasizes the nonnumeric Trace heading", () => {
  const text = "Lancez une Trace de force double. Si la Trace réussit, gagnez 1 crédit.";
  const bold = options => ruleTextGroups(text,options).flatMap(g=>g.items).filter(i=>i.bold).map(i=>i.raw);
  assert.deepEqual(bold({frenchPrintedTerms:true}), []);
  assert.deepEqual(bold({frenchPrintedTerms:true,frenchTraceFormula:true}), ["Trace"]);
});

test("RIP French quoted spending infinitive uses the action glyph without changing other sets", () => {
  const text = "La Corpo peut dépenser une action et payer [6].";
  assert.deepEqual(symbols(text, {frenchPrintedTerms:true}), [{symbol:"gridmark",amount:6}]);
  const options = {frenchPrintedTerms:true,frenchInfinitiveCost:true};
  assert.deepEqual(symbols(text, options), [{symbol:"action",amount:1},{symbol:"gridmark",amount:6}]);
  assert.equal(ruleTextFromGroups(ruleTextGroups(text,options)),text);
  assert.deepEqual(symbols("Sans dépenser d’action.",options), []);
});

test("Wartungsfenster marks complete FR game terms, not word parts or names", () => {
  const text = "Pions Reconstruction, pion Avancement, pions Virus Chaos ; muraille, Sentinelle d’or, antiporteur et Brise‑glaces.";
  const options = {
    frenchPrintedTerms: true,
    frenchMaintenanceWindowTerms: true,
    cardTypeReferences: ["icebreaker"],
    cardTitle: "Sentinelle d’or",
  };
  const groups = ruleTextGroups(text, options);
  assert.equal(ruleTextFromGroups(groups), text);
  const bold = groups.flatMap((group) => group.items)
    .filter((item) => item.bold).map((item) => item.raw).join(" ");
  assert.equal(bold, "Pions Reconstruction pion Avancement pions Virus Chaos Brise‑glaces");
  const baseline = ruleTextGroups("Pions Reconstruction.", { frenchPrintedTerms: true });
  assert.equal(baseline.flatMap((group) => group.items).some((item) => item.bold), false);
});

test("Wartungsfenster FR preserves the two options, costs and conditional Trace", () => {
  const options = { frenchPrintedTerms: true, frenchMaintenanceWindowTerms: true };
  const text = "Placez 1 marqueur de tension et choisissez 1 option :\n• Le Runner perd 2 crédits.\n• Trace 3, qui donne 1 tag au Runner si elle réussit.";
  const groups = ruleTextGroups(text, options);
  assert.equal(ruleTextFromGroups(groups), text);
  assert.equal(groups.filter((group) => group.leadingWhitespace.includes("\n") && group.raw === "•").length, 2);
  assert.deepEqual(symbols(text, options), [{symbol:"gridmark",amount:2}]);
  const bold = groups.flatMap((group) => group.items).filter((item) => item.bold).map((item) => item.raw).join(" ");
  assert.equal(bold, "marqueur de tension Trace");
  const cost = "Dépensez une action : Piochez 2 cartes.";
  assert.deepEqual(symbols(cost, options), [{symbol:"action",amount:1}]);
  assert.equal(ruleTextFromGroups(ruleTextGroups(cost, options)), cost);
});
