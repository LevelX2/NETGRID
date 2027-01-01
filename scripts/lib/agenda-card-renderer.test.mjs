import { validateFullCardImage } from "../../packages/card-images/src/full-card-encoding.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../../packages/catalog/src/index.ts";
import { AGENDA_FRAME_ID, renderAgendaCardSvg } from "./corp-card-renderer.mjs";

const skinRoot = new URL(
  "../../data/card-assets/localized/de/",
  import.meta.url,
);
const skin = JSON.parse(
  await readFile(new URL("cards.de.json", skinRoot), "utf8"),
);
const catalog = createRuntimeCardsById();
const expected = new Map([
  [400, "KI-Finanzvorstand"],
  [401, "KI-Sicherheitsdirektoren"],
  [402, "Biowaffenentwicklung"],
  [403, "Schwarz-ICE-Qualitätssicherung"],
  [404, "Konzernbonus"],
  [405, "Konzernputsch"],
  [406, "Personalabbau"],
  [407, "Betriebsausflug"],
  [408, "Konzernkrieg"],
  [409, "Datenfort-Rückgewinnung"],
  [410, "Polizeivertrag Detroit"],
  [411, "Stärkung der Belegschaft"],
  [412, "Durchbruch in der Verschlüsselung"],
  [413, "Führungskräfte-Extraktion"],
  [414, "Genetikpionier-Abwerbung"],
  [415, "Feindliche Übernahme"],
  [416, "ICE-Transmutation"],
  [417, "Hauptquartier-Verlegung"],
  [418, "Meeresarkologie"],
  [419, "Netwatch-Einsatzzentrale"],
  [420, "Solo-Einsatzteam"],
  [421, "Politischer Putsch"],
  [422, "Politischer Umsturz"],
  [423, "Polymer-Durchbruch"],
  [424, "Priorisierte Anforderung"],
  [425, "Private Cybernet-Polizei"],
  [426, "Projekt Babylon"],
  [427, "Sicherheitsnetz-Optimierung"],
  [428, "Sicherheitssäuberung"],
  [429, "Einsatzgruppe Kali"],
  [430, "Zweigniederlassung"],
  [431, "Überlegene Netzbarrieren"],
  [432, "Tycho-Erweiterung"],
]);

test("reviewed German agenda faces bind complete canonical text and original printed values", async () => {
  assert.equal(skin.scope.counts.agenda.actual, 47);
  const modern = skin.cards.filter(
    (card) =>
      card.frameId === AGENDA_FRAME_ID && card.sourceSetId === "originalset-v1",
  );
  assert.equal(modern.length, 33);
  assert.deepEqual(
    modern.map((card) => card.cardId).sort((a, b) => a - b),
    [...expected.keys()].sort((a, b) => a - b),
  );
  const names = new Set();
  for (const card of modern) {
    const source = catalog[card.cardId];
    assert.equal(card.printingId, source.printingId);
    assert.equal(card.localizedTitle, expected.get(card.cardId));
    assert.equal(card.localizedTitle, source.localizations.de.title);
    assert.equal(card.localizedRulesText, source.localizations.de.rulesText);
    assert.equal(
      card.advancementRequirement,
      source.numeric.advancementRequirement,
    );
    assert.equal(card.agendaPoints, source.numeric.agendaPoints);
    assert.equal(card.sourceText, source.text);
    assert(!names.has(card.localizedTitle));
    names.add(card.localizedTitle);
    assert(
      !/Gridmark|aktivieren|Projektpunkt|Advancement-Counter/.test(
        card.localizedRulesText,
      ),
    );
  }
  const otherTitles = Object.values(catalog)
    .filter((card) => !expected.has(card.catalogCardId))
    .flatMap((card) => [card.title, card.localizations?.de?.title]);
  otherTitles.push(
    ...skin.cards
      .filter((card) => !expected.has(card.cardId))
      .map((card) => card.localizedTitle),
  );
  for (const name of names)
    assert(!otherTitles.includes(name), `German title collision: ${name}`);
});

test("published German faces retain every rule and visibly enclose the text in blue", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const card of skin.cards.filter((card) => expected.has(card.cardId))) {
      const face = await renderAgendaCardSvg(
        page,
        {
          id: card.printingId,
          title: card.localizedTitle,
          rulesText: card.localizedRulesText,
          typeLabel: card.localizedTypeLabel,
          advancementRequirement: card.advancementRequirement,
          points: card.agendaPoints,
          locale: "de",
          footer: "ORIGINALSET",
        },
        await readFile(new URL(card.art, skinRoot)),
      );
      assert(
        face.layout.ruleFont >= 28,
        `Unreadable rule size: ${card.cardId}`,
      );
      assert(face.layout.bottom <= face.layout.limit);
      assert.equal(
        face.layout.lines
          .map((line) => line.text)
          .join(" ")
          .replace(/\s/g, ""),
        card.localizedRulesText.replace(/\s/g, ""),
      );
      assert(
        face.layout.lines.every((line) => line.width <= line.availableWidth),
      );
      const png = await readFile(new URL(card.rendered.full, skinRoot));
      await validateFullCardImage(png);
      const pixels = await page.evaluate(async (base64) => {
        const image = new Image();
        image.src = `data:image/webp;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(image, 0, 0);
        return [
          [58, 800],
          [704, 800],
          [400, 612],
          [400, 1000],
        ].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
      }, png.toString("base64"));
      for (const [r, g, b, alpha] of pixels)
        assert(
          b > r + 70 && b > g + 40 && alpha === 255,
          `Agenda blue missing: ${card.cardId}`,
        );
    }
  } finally {
    await browser.close();
  }
});
