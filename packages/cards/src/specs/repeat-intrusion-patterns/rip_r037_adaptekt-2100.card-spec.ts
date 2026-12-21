import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1214),
    title: "Adaptek™ 2100",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+1 MU.\nReduce the installation cost of any non-cybernetic chip hardware by [3], to a minimum of [0].",
    localizations: {
      de: {
        title: "Adaptek™ 2100",
        rulesText:
          "Du erhältst 1 zusätzliche MU.\nSenke die Installationskosten jeder nicht kybernetischen Chip-Hardware um [3] auf mindestens [0].",
      },
      fr: {
        title: "Adaptek™ 2100",
        rulesText:
          "Vous gagnez 1 MU.\nRéduisez de [3] le coût d’installation de tout matériel Puce non Cybernétique, jusqu’à un minimum de [0].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r037--adaptek-2100--adaptekt-2100",
        note: "RIP-R037; Runner S. 5, Zeile 2, Spalte 1. Preisnachlass gilt nur für Chip-Hardware ohne Kybernetik-Untertyp.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["deck"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      memoryLimitBonus: 1,
    },
    hardwareDeck: true,
    modifiers: [
      {
        kind: "runner_install_cost",
        operation: "reduce",
        amount: 3,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        visibility: "public",
        appliesTo: {
          cardType: "hardware",
          requiredSubtype: "chip",
          excludedSubtype: "cybernetics",
        },
      },
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r037",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R037",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
