import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import { geometry } from "../../docs/ui-designsets/maintenance-window/frames.mjs";

const shell = (id, locale, text, { width, region, typography = true } = {}) => {
  const box = geometry("upgrade");
  if (width) box.rules.width = width;
  return {
    id,
    title: "",
    typeLabel: "Région",
    family: "upgrade",
    side: "corp",
    locale,
    frenchTypography: typography,
    geometry: box,
    rulesText: text,
    paragraphs: text.split("\n\n"),
    ruleGroups: text.split("\n\n").map((p) =>
      ruleTextGroups(p, {
        frenchPrintedTerms: locale === "fr",
        cardTypeReferences: true,
      }),
    ),
    ...(region ? { ruleNote: { kind: "region", text: region } } : {}),
  };
};

test("French Originalset notes and punctuation fit without orphaned glyphs", async () => {
  const browser = await chromium.launch({
    ...(process.env.NETGRID_CARD_CHROMIUM
      ? { executablePath: process.env.NETGRID_CARD_CHROMIUM }
      : {}),
  });
  try {
    const page = await browser.newPage();
    await page.setContent("<html><body></body></html>");
    const ribbon =
      "(Rezzez une région dès que vous l’installez. Effacez les régions plus anciennes.)";
    const text =
      "Un passage est mesuré : puis « Allez ! » ; 2 dégâts. Toute Porte de code est rezzée.";
    const cards = [
      shell("fr-wrap", "fr", text, { width: 285 }),
      shell("fr-region", "fr", `Gagnez [2].\n\n${ribbon}`, { region: ribbon }),
      shell("de-with", "de", "Zahle 2 Credits : ziehe eine Karte."),
      shell("de-without", "de", "Zahle 2 Credits : ziehe eine Karte.", {
        typography: false,
      }),
      shell("en-with", "en", "Spend 1 action : draw a card."),
      shell("en-without", "en", "Spend 1 action : draw a card.", {
        typography: false,
      }),
    ];
    const format = "(Unique seulement en Revised Constructed.)";
    const hint = "(La Corpo peut retirer tous les pions Virus.)";
    const scoped = shell("fr-format", "fr", `Gagnez [2].\n\n${hint}`);
    scoped.rulesText += "\n" + format;
    scoped.ruleGroups.at(-1).push({
      raw: format,
      forceLineBefore: true,
      items: [{ kind: "text", raw: format, text: format, bold: true }],
    });
    cards.push(scoped);
    const out = await layoutCardFaces(page, cards);
    const lines = out["fr-wrap"].lines.map((x) => x.text);
    assert(lines.length > 2);
    assert(lines.some((line) => line.includes("Porte de code")));
    assert(lines.some((line) => line.includes("2 dégâts")));
    assert(lines.every((line) => !/^[:;!?»]/u.test(line) && !/«$/u.test(line)));
    const note = out["fr-region"].reminder;
    assert.equal(note.italic, false);
    assert(
      note.lines
        .flatMap((l) => l.items)
        .some((i) => i.text === "régions" && i.bold),
    );
    const formatNote = out["fr-format"].reminder;
    assert.equal(formatNote.italic, true);
    assert.deepEqual(
      formatNote.lines.map((l) => l.text),
      [hint, format],
    );
    assert.deepEqual(
      formatNote.lines.at(-1).items.map((i) => i.bold),
      [true],
    );
    assert.deepEqual(out["de-with"], out["de-without"]);
    assert.deepEqual(out["en-with"], out["en-without"]);
  } finally {
    await browser.close();
  }
});
