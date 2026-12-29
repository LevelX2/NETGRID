import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { readPrintedCardSpecBinding } from "../../studio/app/src/reference-cards.ts";
import {
  normalCardGeometry,
  templateCard,
} from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";

test("Priority Relay's approved DE/EN text keeps compact type and the standard picture window", async () => {
  const specPath =
    "packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec.ts";
  const printed = readPrintedCardSpecBinding(
    await readFile(new URL(`../../${specPath}`, import.meta.url), "utf8"),
    specPath,
    "maintenance-window",
  );
  const cards = ["de", "en"].map((locale) => {
    const text = printed.texts[locale];
    return {
      ...templateCard("node"),
      id: `priority-relay-${locale}`,
      locale,
      title: text.title,
      unique: printed.characteristics.unique,
      typeLabel: locale === "de" ? "Node – Einzigartig" : "Node – Unique",
      rulesText: text.rulesText,
      ruleGroups: text.rulesText
        .split(/\n\s*\n/u)
        .map((paragraph) =>
          ruleTextGroups(paragraph, { cardTitle: text.title }),
        ),
      geometry: normalCardGeometry(printed.cardDefinitionId, "node"),
    };
  });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent("<html><body></body></html>");
    const layouts = await layoutCardFaces(page, cards);
    for (const card of cards) {
      const layout = layouts[card.id];
      assert.equal(card.geometry.art.h, 528);
      assert.equal(card.geometry.rules.y, 694);
      assert.ok(layout.ruleFont >= card.geometry.rules.min && layout.ruleFont <= card.geometry.rules.max, card.locale);
      assert.equal(layout.belowProfileMinimum, false);
      assert.equal(layout.reminder.kind, "printed");
      assert.ok(layout.reminder.bottom <= card.geometry.rules.bottom);
      assert.equal(
        [...layout.lines, ...layout.reminder.lines]
          .map((line) => line.text)
          .join(" ")
          .replace(/\s+/gu, ""),
        card.rulesText.replace(/\s+/gu, ""),
      );
    }
    const rulesText = Array(4).fill(cards[0].rulesText).join("\n\n");
    await assert.rejects(
      layoutCardFaces(page, [
        {
          ...cards[0],
          id: "priority-relay-overflow",
          rulesText,
          ruleGroups: rulesText
            .split(/\n\s*\n/u)
            .map((text) => ruleTextGroups(text)),
        },
      ]),
      /Complete rules do not fit[^\n]*: priority-relay-overflow/u,
    );
  } finally {
    await browser.close();
  }
});
