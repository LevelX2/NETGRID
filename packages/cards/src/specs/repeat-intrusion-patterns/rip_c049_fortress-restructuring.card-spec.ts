import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1149),
    title: "Fortress Restructuring",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install a piece of ice as the innermost ice on a data fort. Ignore all installation costs.",
    localizations: {
      de: {
        title: "Umbau der Festung",
        rulesText:
          "Installiere ein ICE als innerstes ICE an einem Datenfort. Ignoriere alle Installationskosten.",
      },
      fr: {
        title: "Restructuration de la forteresse",
        rulesText:
          "Installez une glace à la position la plus interne d’un fort de données. Ignorez tous les frais d’installation.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c049--umbau-der-festung--fortress-restructuring",
        note: "RIP-C049; Korp Seite 7, Zeile 1, Spalte 1. HQ als Herkunft, bereits vorhandenes beliebiges erlaubtes Fort als Ziel. Die Operation kostet vier; die Installation hat keinen eigenen Kredit- oder Aktionenpreis.",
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
        credits: 4,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey("corp_utility_install_hq_ice_innermost"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "install_hq_ice_innermost_without_install_costs",
      visibility: "hidden_info_barrier",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c049",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C049",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
