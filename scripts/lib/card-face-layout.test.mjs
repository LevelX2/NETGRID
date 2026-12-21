import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import {
  cardSvg,
  geometry,
  normalCardGeometry,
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
          noteBold: [...note.querySelectorAll("text")]
            .filter((element) => Number(getComputedStyle(element).fontWeight) >= 700)
            .map((element) => element.textContent).join(" "),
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
      assert.equal(actual.noteBold, {
        de: "Überlastungsmarker",
        en: "overload counter",
        fr: "pion Surcharge",
      }[locale]);
      assert.equal(actual.coins, 3);
      assert.equal(actual.subs, 1);
    }
  } finally {
    await browser.close();
  }
});

test("DE/EN overload programs fit the standard picture window with a separate italic reminder", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const cases = [
      [
        "de",
        "Lichtbogenlampe",
        "Programm – Detection – 1 MU",
        "1 Aktion + 1 Credit: Decke 1 ungerezztes ICE auf.\n\nÜberlastung: Bei Runbeginn, 1 Credit: Decke 1 oder 2 ungerezzte ICE auf dem angegriffenen Fort auf.\n\nWartung: 1 Aktion + 1 Credit: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
      ],
      [
        "en",
        "Arc Lamp",
        "Program – Detection – 1 MU",
        "1 action + 1 credit: Expose an unrezzed piece of ice.\n\nOverload: At run start, 1 credit: Expose 1 or 2 unrezzed ice on the attacked data fort.\n\nMaintenance: 1 action + 1 credit: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
      ],
    ];
    for (const [locale, title, typeLabel, rulesText] of cases) {
      const card = {
        ...templateCard("program"),
        id: `program-overload-${locale}`,
        locale,
        title,
        typeLabel,
        cost: 2,
        unique: false,
        rulesText,
        ruleGroups: rulesText
          .split(/\n\s*\n/u)
          .map((p) => ruleTextGroups(p, { cardTitle: title })),
        geometry: geometry("program"),
      };
      assert.equal(card.geometry.art.h, 528);
      assert.equal(card.geometry.rules.y, 694);
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      assert.ok(layout.ruleFont >= card.geometry.rules.min);
      assert.equal(layout.belowProfileMinimum, false);
      assert.equal(layout.reminder.kind, "printed");
      assert.ok(layout.reminder.font < layout.ruleFont);
      await page.setContent(
        cardSvg(card, layout, { illustration: "placeholder" }),
      );
      const actual = await page.evaluate(() => {
        const rules = document.querySelector('[id$="-field-rules"]').getBBox();
        const reminder = document.querySelector('[data-card-reminder="printed"]');
        const note = reminder.getBBox();
        return {
          rulesBottom: rules.y + rules.height,
          noteTop: note.y,
          noteBottom: note.y + note.height,
          noteStyle: getComputedStyle(reminder).fontStyle,
          noteBold: [...reminder.querySelectorAll("text")]
            .filter((element) => Number(getComputedStyle(element).fontWeight) >= 700)
            .map((element) => element.textContent).join(" "),
          coins: document.querySelectorAll('[data-card-symbol="credit"]').length,
        };
      });
      assert.ok(actual.noteTop >= actual.rulesBottom + 10);
      assert.ok(actual.noteBottom <= card.geometry.rules.bottom + 1);
      assert.equal(actual.noteStyle, "italic");
      assert.equal(actual.noteBold, locale === "de" ? "Überlastungsmarker" : "overload counter");
      assert.equal(actual.coins, 3);
    }
  } finally {
    await browser.close();
  }
});

test("explicit Node frame studies keep the rules surface and separator with their geometry", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const family of ["node"]) {
      const rulesText = "Überlastung: Nutze die besondere Wirkung.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)";
      const card = {
        ...templateCard(family),
        id: `expanded-${family}`,
        locale: "de",
        unique: false,
        title: "Measured card",
        typeLabel: family,
        rulesText,
        ruleGroups: rulesText.split(/\n\s*\n/u).map(p => ruleTextGroups(p)),
        geometry: geometry(family, undefined, { rulesInset: 120 }),
      };
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      await page.setContent(cardSvg(card, layout, { illustration: "placeholder" }));
      const actual = await page.evaluate(() => {
        const panel = document.querySelector('[data-frame-rules-panel="true"]');
        const type = document.querySelector('[id$="-field-type"]').getBBox();
        const rules = document.querySelector('[id$="-field-rules"]').getBBox();
        const seam = document.querySelector('[id$="-frame-overlay"] circle');
        return {
          panelY: panel.getBBox().y,
          typeY: type.y,
          typeBottom: type.y + type.height,
          rulesY: rules.y,
          rulesBottom: rules.y + rules.height,
          seamY: Number(seam.getAttribute("cy")),
        };
      });
      const artBottom = card.geometry.art.y + card.geometry.art.h;
      assert.equal(actual.panelY, artBottom + (family === "node" ? 32 : 34));
      assert.equal(actual.seamY, artBottom + 18);
      assert.ok(actual.typeY > actual.panelY);
      assert.ok(actual.rulesY > actual.typeBottom);
      assert.ok(actual.rulesBottom <= card.geometry.rules.bottom);
      assert.ok(layout.ruleFont >= card.geometry.rules.min);
    }
  } finally { await browser.close(); }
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

test("DE/EN flavor remains complete, italic and clear of rules and Sentry strength", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const [locale, flavorText] of [
      ["de", "„Der Biss tat nicht weh.\nDie Rechnung schon.“"],
      ["en", "“The bite didn’t hurt. The bill did.”"],
    ]) {
      for (const family of ["ice", "upgrade"]) {
        const rulesText = family === "upgrade"
          ? locale === "de" ? "Ziehe eine Karte." : "Draw a card."
          : locale === "de"
            ? "Solange Waran das einzige ICE seines Datenforts ist, hat es +3 Stärke.\n\n→ Der Runner verliert 2 Credits, soweit vorhanden.\n\n→ Beende den Run."
            : "While Monitor Lizard is the only piece of ice on its data fort, it has +3 strength.\n\n→ The Runner loses 2 credits, or all remaining credits if fewer.\n\n→ End the run.";
        const card = {
          ...templateCard(family),
          id: `flavor-${family}-${locale}`,
          locale,
          unique: true,
          iceKind: "sentry",
          title: locale === "de" ? "Waran" : "Monitor Lizard",
          typeLabel: family === "ice" ? "Ice-Sentry" : "Upgrade",
          strength: family === "ice" ? 1 : null,
          rulesText,
          flavorText,
          ruleGroups: rulesText.split(/\n\s*\n/u).map((text) => ruleTextGroups(text)),
          geometry: geometry(family, family === "ice" ? "sentry" : undefined),
        };
        const plain = { ...card, id: `${card.id}-plain`, flavorText: undefined };
        const layouts = await layoutCardFaces(page, [card, plain]);
        const layout = layouts[card.id];
        assert.deepEqual(layout.lines, layouts[plain.id].lines);
        assert.equal(layout.ruleFont, layouts[plain.id].ruleFont);
        assert.equal(layouts[plain.id].flavor, null);
        const completeFlavor = flavorText.replace(/\s+/gu, " ");
        assert.equal(layout.flavor.lines.map((line) => line.text).join(" "), completeFlavor);
        if (flavorText.includes("\n")) assert.equal(layout.flavor.lines.length, 2);
        assert.ok(layout.flavor.font < layout.ruleFont);
        await page.setContent(cardSvg(card, layout, { illustration: "placeholder" }));
        const actual = await page.evaluate(() => {
          const flavor = document.querySelector('[data-field="flavor"]');
          const box = flavor.getBBox();
          const rules = document.querySelector('[id$="field-rules"]').getBBox();
          const note = document.querySelector('[data-card-reminder="unique"]')?.getBBox();
          return {
            text: [...flavor.querySelectorAll("text")].map((node) => node.textContent).join(" "),
            style: getComputedStyle(flavor).fontStyle,
            x: box.x,
            right: box.x + box.width,
            top: box.y,
            bottom: box.y + box.height,
            rulesBottom: rules.y + rules.height,
            noteBottom: note ? note.y + note.height : null,
          };
        });
        assert.equal(actual.text, completeFlavor);
        assert.equal(actual.style, "italic");
        assert.ok(actual.top > actual.rulesBottom + 10);
        assert.ok(actual.x >= card.geometry.rules.x - 2);
        assert.ok(actual.right <= card.geometry.rules.x + card.geometry.rules.width + 2);
        assert.ok(actual.bottom <= card.geometry.rules.bottom + 2);
        if (actual.noteBottom !== null) assert.ok(actual.top > actual.noteBottom + 10);
        for (const line of layout.flavor.lines)
          assert.ok(line.width <= line.availableWidth);
        const crowded = structuredClone(card);
        crowded.geometry.rules.bottom = layout.bottom + 20;
        await assert.rejects(layoutCardFaces(page, [crowded]), /Complete flavor text does not fit/);
      }
    }
  } finally {
    await browser.close();
  }
});

test("long original titles retain their full name and minimum font in the normal title field", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const card = { ...sample("long-title", "en", false), ...templateCard("hardware") };
    Object.assign(card, {
      id: "long-title",
      title: 'Omnitech "Spinal Tap" Cybermodem',
      locale: "en",
      unique: false,
      rulesText: "+1 MU.",
      ruleGroups: [ruleTextGroups("+1 MU.")],
      geometry: geometry("hardware"),
    });
    const layout = (await layoutCardFaces(page, [card]))[card.id];
    assert.equal(layout.titleFont, card.geometry.title.min);
    assert.equal(layout.titleFitWidth, card.geometry.title.width);
    const svg = cardSvg(card, layout, { illustration: "placeholder" });
    assert.ok(svg.includes('Omnitech &quot;Spinal Tap&quot; Cybermodem'));
    assert.ok(svg.includes(`textLength="${card.geometry.title.width}" lengthAdjust="spacingAndGlyphs"`));
    await page.setContent(svg);
    const printedWidth = await page.locator('[id$="-field-title"] text').evaluate(node => node.getBBox().width);
    assert.ok(printedWidth <= card.geometry.title.width + 0.1);
    await assert.rejects(
      layoutCardFaces(page, [{ ...card, title: "A very long title that exceeds the permitted ten percent horizontal condensation" }]),
      /Title does not fit/,
    );
  } finally {
    await browser.close();
  }
});

test("Service Bay retains complete DE/EN rules and 28px symbols in the standard Upgrade window", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const cases = [
      {
        locale: "de",
        title: "Servicebucht",
        typeLabel: "Upgrade – Leittechnik",
        rulesText:
          "1 Aktion: Lege 1 ICE aus Archives offen als Ersatzteil auf diese Karte, falls hier kein Ersatzteil liegt.\nDas Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.\nNachdem der Runner das letzte ICE dieses Forts passiert oder hier einen Run ohne ICE beginnt, darfst du das Ersatzteil ohne Aktion ganz innen an diesem Fort installieren. Senke dabei die Installationskosten um 2 Credits (Minimum 0). Der Runner nähert sich dem neuen ICE.\nWenn diese Karte die Installation verlässt, lege ihr verbliebenes Ersatzteil offen nach Archives.",
      },
      {
        locale: "en",
        title: "Service Bay",
        typeLabel: "Upgrade – Control System",
        rulesText:
          "1 action: Place 1 ice from Archives face up on this card as a spare part if there is no spare part here.\nThe spare part is not installed and its abilities are inactive.\nAfter the Runner passes this fort’s last ice or starts a run here with no ice, you may install the spare part at this fort’s innermost position without spending an action. Reduce its installation cost by 2 credits (minimum 0). The Runner approaches the new ice.\nWhen this card ceases to be installed, put its remaining spare part into Archives face up.",
      },
    ];
    for (const { locale, title, typeLabel, rulesText } of cases) {
      const card = {
        ...templateCard("upgrade"),
        id: `service-bay-${locale}`,
        locale,
        unique: false,
        title,
        typeLabel,
        rulesText,
        ruleGroups: [
          ruleTextGroups(rulesText, {
            cardTitle: title,
            germanMaintenanceWindowTerms: locale === "de",
            cardType: "upgrade",
            cardTypeReferences: true,
          }),
        ],
        geometry: normalCardGeometry(1229, "upgrade", undefined, locale),
      };
      assert.deepEqual(card.geometry.art, geometry("upgrade").art);
      for (const field of ["x", "y", "width", "bottom", "exclusions"])
        assert.deepEqual(
          card.geometry.rules[field],
          geometry("upgrade").rules[field],
        );
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      assert.equal(layout.belowProfileMinimum, false);
      assert.ok(layout.ruleFont >= 28);
      assert.ok(layout.bottom <= card.geometry.rules.bottom);
      assert.ok(
        layout.lines.every((line) => line.width <= line.availableWidth),
      );
      const items = layout.lines.flatMap((line) => line.items);
      assert.ok(items.some((item) => item.symbol === "action"));
      assert.ok(
        items.some((item) => item.symbol === "gridmark" && item.amount === 2),
      );
      assert.ok(items.every((item) => item.size >= 28));
      assert.equal(
        layout.lines
          .map((line) => line.text)
          .join(" ")
          .replace(/\s+/gu, " ")
          .trim(),
        rulesText.replace(/\s+/gu, " ").trim(),
      );
      await page.setContent(
        cardSvg(card, layout, { illustration: "placeholder" }),
      );
      const textSizes = await page
        .locator('[id$="-field-rules"] text')
        .evaluateAll((elements) =>
          elements.map((element) =>
            parseFloat(getComputedStyle(element).fontSize),
          ),
        );
      assert.ok(textSizes.length > 0);
      assert.ok(textSizes.every((size) => size >= 28));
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

test("French line breaks keep punctuation with the title and flavor text", async () => {
  const browser = await chromium.launch({ args: ["--mute-audio"] });
  try {
    const rulesText = "Le Runner accède à « Coup monté ! », puis continue.";
    const flavorText = "« Vous pouvez garder le café. Pour le moment. »";
    const cards = Array.from({ length: 30 }, (_, i) => {
      const card = sample(`fr-quote-${i}`, "fr", false);
      return {
        ...card,
        rulesText,
        paragraphs: [rulesText],
        ruleGroups: [ruleTextGroups(rulesText)],
        flavorText,
        geometry: {
          ...card.geometry,
          rules: { ...card.geometry.rules, width: 320 + i * 10 },
        },
      };
    });
    const layouts = await layoutCardFaces(await browser.newPage(), cards);
    for (const { lines, flavor } of Object.values(layouts)) {
      assert.equal(lines.map((line) => line.text).join(" "), rulesText);
      assert.equal(flavor.lines.map((line) => line.text).join(" "), flavorText);
      for (const line of [...lines, ...flavor.lines]) {
        assert.doesNotMatch(line.text, /^[!?»]/u);
        assert.ok(line.width <= line.availableWidth);
      }
    }
  } finally {
    await browser.close();
  }
});

test("French title layout includes the right edge of the final glyph", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const card = {
      ...sample("proteus-135", "fr", false),
      title: "Stimulateurs corticaux",
      family: "hardware",
      geometry: geometry("hardware"),
    };
    const { width } = card.geometry.title;
    const layouts = await layoutCardFaces(page, [card], { titlesOnly: true });
    const { titleFont, titleFitWidth } = layouts[card.id];
    const fit = titleFitWidth ? `textLength="${titleFitWidth}" lengthAdjust="spacingAndGlyphs"` : "";
    await page.setContent(
      `<svg width="756" height="130"><text x="54" y="98" font-family="Impact" font-size="${titleFont}" ${fit}>${card.title}</text></svg>`,
    );
    const bounds = await page.locator("text").evaluate((text) => text.getBBox().width);
    assert.ok(bounds <= width + 1, `Visible width ${bounds} exceeds title field ${width}`);
  } finally {
    await browser.close();
  }
});

test("long French titles use two complete Impact lines in the standard field", async () => {
  const browser = await chromium.launch();
  try {
    const card = { ...sample("cm-r024", "fr", false), title: "Directeur de l’académie Wilson Memorial", family: "resource", geometry: geometry("resource") };
    const layouts = await layoutCardFaces(await browser.newPage(), [card], { titlesOnly: true });
    assert.deepEqual(layouts[card.id].lines, ["Directeur de l’académie", "Wilson Memorial"]);
    assert.equal(layouts[card.id].titleFont, card.geometry.title.min);
  } finally {
    await browser.close();
  }
});
