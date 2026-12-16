import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1284),
    title: "Microtech License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: The Corp trashes the top card of R&D face down. Use only after a successful run on R&D this turn.\nIf the Corp trashes this license, it may shuffle all cards in Archives into R&D.\nYou cannot install this while a license is in play.",
    localizations: {
      de: {
        title: "Microtech-Lizenz",
        rulesText:
          "A: Die Korp trasht die oberste F&E-Karte verdeckt. Nur nach einem erfolgreichen Run auf F&E in diesem Zug.\nTrasht die Korp diese Lizenz, darf sie das gesamte Archiv in F&E mischen.\nNicht installierbar, solange eine Lizenz im Spiel ist.",
      },
      fr: {
        title: "Licence Microtech",
        rulesText:
          "A : La Corpo détruit face cachée la première carte de R&D. Utilisez uniquement après un piratage réussi de R&D ce tour.\nSi la Corpo détruit cette licence, elle peut mélanger toutes les Archives dans R&D.\nImpossible d’installer si une autre licence est en jeu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r064--microtech-lizenz--microtech-license",
        note: "Original-PDF S. 8, Zeile 2, Spalte 4; App-ID 1241 ist belegt. Alle Karten im Archiv umfasst offene und verdeckte Karten; HQ bleibt unverändert. Andere Abgangsarten lösen die Korp-Option nicht aus.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["license"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerRdTopTrashAfterSuccess: { kind: "trash_top_rd_facedown", amount: 1 },
    runnerLicenseCorpTrash: { kind: "corp_may_shuffle_archives_into_rd" },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r064",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R064",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
