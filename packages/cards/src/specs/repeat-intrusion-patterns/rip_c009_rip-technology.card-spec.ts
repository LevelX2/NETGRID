import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1109),
    title: "RIP Technology",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "The cost to rez RIP ice is reduced by [1] to a minimum of [0].",
    localizations: {
      de: {
        title: "RIP-Technologie",
        rulesText:
          "Die Rezkosten von RIP-ICE sinken um [1] auf mindestens [0].",
      },
      fr: {
        title: "Technologie RIP",
        rulesText:
          "Le coût de rez des glaces RIP est réduit de [1], jusqu’à un minimum de [0].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c009--rip-technologie--rip-technology",
        note: "RIP-C009; kuratierter Kartenwortlaut, Original-PDF S. 2.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "rez_cost",
        operation: "reduce",
        amount: 1,
        activeWhile: "scored",
        sourceZone: "corp_scored_agenda",
        visibility: "public",
        appliesTo: { cardType: "ice", subtype: "rip" },
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c009",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C009",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
