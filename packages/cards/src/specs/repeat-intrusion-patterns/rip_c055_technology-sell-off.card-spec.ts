import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1155),
    title: "Technology Sell-Off",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Trash up to 5 cards from the top of R&D. Gain [2] for each card trashed this way.",
    localizations: {
      de: {
        title: "Technologieausverkauf",
        rulesText:
          "Trashe bis zu 5 Karten von oben aus F&E. Erhalte [2] für jede so getrashte Karte.",
      },
      fr: {
        title: "Liquidation de technologies",
        rulesText:
          "Effacez jusqu’à 5 cartes du sommet de la R&D. Gagnez [2] par carte ainsi effacée.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c055--technologieausverkauf--technology-sell-off",
        note: "RIP-C055; Korp Seite 7, Zeile 2, Spalte 3. Wählbar sind null bis fünf tatsächlich vorhandene Karten; F&E wird weder betrachtet noch gemischt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey("corp_utility_trash_rd_for_income"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_up_to_from_rd_gain_credits",
      maximum: 5,
      creditsPerCard: 2,
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c055",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C055",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
