import { createRuntimeCardsById } from "@netgrid/catalog";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import { localizedServerDisplayLabel } from "../app/action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { actionPresentationText } from "./action-presentation";
import {
  CARD_RULE_TRANSLATION_CATALOGS,
  cardRulesText,
} from "./card-rule-translations";

const messages = { de, en, fr };
const catalog = createRuntimeCardsById();
const productSets = new Set([
  "originalset-v1",
  "classic",
  "proteus",
  "maintenance-window",
]);

function rules(id: number, locale: "de" | "en" | "fr"): string {
  const card = catalog[id];
  if (!card) throw new Error(`Missing terminology fixture: ${id}`);
  return cardRulesText({
    definitionId: card.catalogCardId,
    englishRulesText: card.text,
    locale,
    ...(card.localizations ? { localizations: card.localizations } : {}),
  });
}

describe("Runner hand terminology", () => {
  it.each([
    ["de", "Hand"],
    ["en", "Grip"],
    ["fr", "Prise en main"],
  ] as const)("names the Runner hand zone in %s", (locale, term) => {
    const translate = createTranslator({ locale, messages: messages[locale] });
    expect(translate("Board.runnerZones.grip")).toBe(term);
  });

  it("uses Runner-Hand when explicitly identifying the side in German", () => {
    const translate = createTranslator({ locale: "de", messages: de });
    expect(translate("Board.runnerZones.runnerGripAria", { count: 2 })).toBe(
      "Runner-Hand 2",
    );
  });

  it("uses Hand in the German card catalog", () => {
    for (const card of Object.values(catalog)) {
      expect(rules(card.catalogCardId, "de"), card.title).not.toMatch(
        /\bgrip\b/iu,
      );
    }
  });
});

describe("trash actions and discard-pile terminology", () => {
  it.each([
    ["de", "Ablage", "Trashen", "Trashkosten", "Karte aus dem Spiel entfernen"],
    ["en", "Heap", "Trash", "Trash cost", "Remove card from the game"],
    ["fr", "Tas", "Effacer", "Coût d’effacement", "Retirer une carte de la partie"],
  ] as const)(
    "uses the same terms on the board, cards, costs and actions in %s",
    (locale, zone, action, cost, remove) => {
      const translate = createTranslator({ locale, messages: messages[locale] });
      expect(translate("Board.runnerZones.heap")).toBe(zone);
      expect(translate("Cards.heap")).toBe(zone);
      const rd = locale === "de" ? "F&E" : "R&D";
      const archives = locale === "de" ? "Archiv" : "Archives";
      expect(actionPresentationText(locale, "serverRd")).toBe(rd);
      expect(actionPresentationText(locale, "serverArchives")).toBe(archives);
      expect(localizedServerDisplayLabel("F&E-Root", locale)).toBe(`${rd}-Root`);
      const hq = locale === "fr" ? "QG" : "HQ";
      expect(localizedServerDisplayLabel("hq", locale)).toBe(hq);
      expect(translate("Chronicle.server.hq")).toBe(hq);
      expect(translate("Chronicle.server.rd")).toBe(rd);
      expect(translate("Chronicle.server.archives")).toBe(archives);
      expect(actionPresentationText(locale, "actionTrash")).toBe(action);
      expect(
        actionPresentationText(locale, "actionTakeCardFromHeap", {
          card: "Afterimage",
        }),
      ).toContain(zone);
      expect(actionPresentationText(locale, "actionMoveToRemoved")).toBe(remove);
      expect(translate("Decks.tooltip.trash")).toBe(cost);
      expect(translate("Decks.table.sort.trash")).toBe(cost);
      expect(translate("Cards.tooltip.trash")).toBe(cost);
      expect(translate("Cards.detail.trash", { value: 3 })).toBe(`${cost} 3`);
      expect(translate("Chronicle.catalog.numeric.trashCost", { value: 3 })).toBe(
        `${cost} 3`,
      );
      expect(translate("Chronicle.entry.stat.trashCost")).toBe(cost);
    },
  );

  it("keeps the Runner zone out of the trash-action vocabulary in all product texts", () => {
    for (const card of Object.values(catalog)) {
      if (!productSets.has(card.setId)) continue;
      expect(card.text, `${card.catalogCardId}:en`).not.toMatch(
        /\b(?:your|the) trash\b(?!\s+cost)|\bfrom trash\b|\bhand, trash,/iu,
      );
      for (const locale of ["de", "fr"] as const) {
        const text = rules(card.catalogCardId, locale);
        expect(text, `${card.catalogCardId}:${locale}`).not.toMatch(
          locale === "de"
            ? /\b(?:dein\w*|dem|den) Trash\b|\bPapierkorb\b|\bTrashing\b|\b(?:zerstör|entsorg|vernicht)\p{L}*/iu
            : /\b(?:poubelle|corbeille|détrui\p{L}*)\b|à la casse/iu,
        );
        const translated =
          card.localizations?.[locale]?.rulesText ??
          CARD_RULE_TRANSLATION_CATALOGS[locale][card.catalogCardId];
        if (translated && /\btrash(?:es|ed|ing)?\b/iu.test(card.text)) {
          expect(translated, `${card.catalogCardId}:${locale}`).toMatch(
            locale === "de" ? /trash/iu : /effac/iu,
          );
        }
      }
    }
  });

  it("preserves discarding from HQ and the separate Runner heap", () => {
    expect(rules(199, "en")).toContain("discards two cards at random from HQ");
    expect(rules(199, "de")).toContain("wirft zufällig zwei Karten aus HQ ab");
    expect(rules(199, "de")).toContain("in die Ablage");
    expect(rules(199, "fr")).toContain("défausse deux cartes au hasard du HQ");
    expect(rules(199, "fr")).toContain("dans le tas");
  });

  it("distinguishes trashing a hand from discarding it or removing it from the game", () => {
    expect(rules(38, "de")).toContain("Trashe deine Hand.");
    expect(rules(38, "fr")).toContain("Effacez toutes les cartes de votre main");
    expect(rules(313, "de")).toContain("deine Ablage");
    expect(rules(313, "de")).toContain("entferne es aus dem Spiel");
    expect(rules(313, "fr")).toContain("votre tas");
    expect(rules(313, "fr")).toContain("retirez-le de la partie au lieu de l’effacer");
    expect(rules(662, "de")).toContain("entferne Nachbild aus dem Spiel");
    expect(rules(662, "de")).toContain("aus deiner Ablage");
    expect(rules(662, "en")).toContain("from your heap");
  });

  it("keeps breaking subroutines distinct from trashing a card", () => {
    expect(rules(37, "de")).toContain("Subroutinen du gerade gebrochen hast");
    expect(rules(37, "de")).not.toMatch(/getrasht|zerstört/iu);
    expect(rules(37, "de")).toContain("[T]");
  });
});
