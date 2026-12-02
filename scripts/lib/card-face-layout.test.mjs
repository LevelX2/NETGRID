import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import {
  cardSvg,
  geometry,
  templateCard,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";

function sample(id, locale, unique = true) {
  const rulesText = locale === "de" ? "Ziehe eine Karte." : "Draw a card.";
  return {
    ...templateCard("upgrade"),
    id,
    locale,
    unique,
    rulesText,
    paragraphs: [rulesText],
    ruleGroups: [ruleTextGroups(rulesText)],
    geometry: geometry("upgrade"),
  };
}

test("authored DE/EN/FR reminders remain complete, smaller and clear of Sentry fields", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const cases = [
      [
        "de",
        "→ Korp wählt eins:\n• Der Runner verliert 1 Credit.\n• Überlastung: Trace 4. Bei Erfolg erhält der Runner 1 Tag und verliert 2 Credits.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf Argus; keine aktiven Subroutinen.)",
      ],
      [
        "en",
        "→ The Corp chooses one:\n• The Runner loses 1 credit.\n• Overload: Trace 4. If successful, the Runner takes 1 tag and loses 2 credits.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on Argus; no active subroutines.)",
      ],
      [
        "fr",
        "→ La Corpo choisit une option :\n• Le Runner perd 1 crédit.\n• Surcharge : Trace 4. En cas de réussite, le Runner reçoit 1 tag et perd 2 crédits.\n\nMaintenance : 1 action + 2 crédits : Retirez le pion Surcharge.\n\n(Surcharge : 1 pion Surcharge sur Argus ; aucune routine active.)",
      ],
    ];
    for (const [locale, rulesText] of cases) {
      const card = {
        ...templateCard("ice"),
        id: `note-${locale}`,
        locale,
        unique: false,
        iceKind: "sentry",
        title: "Argus",
        typeLabel: "Ice-Sentry / Bloodhound",
        rulesText,
        ruleGroups: rulesText
          .split(/\n\s*\n/u)
          .map((p) => ruleTextGroups(p, { cardTitle: "Argus" })),
        geometry: geometry("ice", "sentry"),
      };
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      assert.equal(layout.reminder.kind, "printed");
      assert.ok(layout.reminder.font < layout.ruleFont);
      assert.ok(layout.ruleFont >= card.geometry.rules.min);
      assert.equal(
        [
          ...layout.lines.map((line) => line.text),
          ...layout.reminder.lines.map((line) => line.text),
        ]
          .join(" ")
          .replace(/\s+/gu, ""),
        rulesText.replace(/\s+/gu, ""),
      );
      await page.setContent(
        cardSvg(card, layout, { illustration: "placeholder" }),
      );
      const actual = await page.evaluate(() => {
        const rules = document.querySelector('[data-field="rules"]').getBBox();
        const note = document.querySelector('[data-card-reminder="printed"]');
        const box = note.getBBox();
        return {
          left: rules.x,
          right: rules.x + rules.width,
          rulesBottom: rules.y + rules.height,
          noteTop: box.y,
          noteBottom: box.y + box.height,
          noteStyle: getComputedStyle(note).fontStyle,
          coins: document.querySelectorAll('[data-card-symbol="credit"]')
            .length,
          subs: document.querySelectorAll('[data-rule-symbol="subroutine"]')
            .length,
        };
      });
      assert.ok(actual.left >= 89);
      assert.ok(actual.right <= 689);
      assert.ok(actual.noteTop >= actual.rulesBottom + 10);
      assert.ok(actual.noteBottom <= 984);
      assert.equal(actual.noteStyle, "italic");
      assert.equal(actual.coins, 3);
      assert.equal(actual.subs, 1);
    }
  } finally {
    await browser.close();
  }
});

test("DE/EN unique reminders fit below complete rules and beside the trash field", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const locale of ["de", "en"]) {
      const card = sample(locale, locale),
        plain = { ...card, id: `${locale}-plain`, unique: false },
        layouts = await layoutCardFaces(page, [card, plain]),
        layout = layouts[card.id],
        reminder = layout.reminder;
      assert.ok(reminder);
      assert.ok(reminder.font < layout.ruleFont);
      assert.deepEqual(layout.lines, layouts[plain.id].lines);
      assert.equal(layout.ruleFont, layouts[plain.id].ruleFont);
      assert.equal(layouts[plain.id].reminder, null);
      assert.ok(
        reminder.lines[0].y - reminder.font * 0.84 >= layout.bottom + 18,
      );
      assert.ok(reminder.bottom <= card.geometry.rules.bottom);
      const wording = reminder.lines.map((line) => line.text).join(" ");
      assert.match(
        wording,
        locale === "de" ? /gleichzeitig installiert/ : /installed at a time/,
      );
      assert.doesNotMatch(wording, /Deck|deck/);
      const svg = cardSvg(card, layout, { illustration: "placeholder" });
      await page.setContent(svg);
      const boxes = await page
        .locator('[data-card-reminder="unique"] text')
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const { x, y, width, height } = node.getBBox();
            return { x, y, width, height };
          }),
        );
      for (const box of boxes) {
        assert.ok(box.y > layout.bottom);
        assert.ok(
          box.x + box.width <= 607,
          "reminder must clear the trash housing",
        );
        assert.ok(
          box.y + box.height <= 1000,
          "reminder must stay inside the rules panel",
        );
      }
    }
  } finally {
    await browser.close();
  }
});

test("crowded cards omit only the optional reminder without shrinking or replacing rules", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(),
      card = sample("crowded", "de"),
      plain = { ...card, id: "crowded-plain", unique: false };
    card.geometry.rules.bottom = card.geometry.rules.y + 45;
    const layouts = await layoutCardFaces(page, [card, plain]);
    assert.equal(layouts[card.id].reminder, null);
    assert.equal(layouts[card.id].ruleFont, card.geometry.rules.max);
    assert.deepEqual(layouts[card.id].lines, layouts[plain.id].lines);
    const svg = cardSvg(card, layouts[card.id], {
      illustration: "placeholder",
    });
    assert.doesNotMatch(svg, /data-card-reminder/);
    assert.ok(svg.includes("Ziehe"));
    await assert.rejects(
      layoutCardFaces(page, [
        { ...sample("missing-locale", "de"), locale: undefined },
      ]),
      /Missing unique reminder locale/,
    );
  } finally {
    await browser.close();
  }
});
