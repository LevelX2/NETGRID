import { cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1111),
    title: "Think Outside the Box",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you rez a piece of ice, reduce the rez cost by [1] to a minimum of [0], unless there is a piece of ice with the same name already rezzed.",
    localizations: {
      de: {
        title: "Um die Ecke denken",
        rulesText:
          "Senke beim Rezzen eines ICE die Rezkosten um [1] auf mindestens [0], es sei denn, es ist bereits ein ICE desselben Namens gerezzt.",
      },
      fr: {
        title: "Sortir des sentiers battus",
        rulesText:
          "Lorsque vous rezzez une glace, réduisez son coût de rez de [1] jusqu’à un minimum de [0], sauf si une glace du même titre est déjà rezzée.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c011--um-die-ecke-denken--think-outside-the-box",
        note: "RIP-C011; Original-PDF S. 2. Vergleiche den gedruckten Namen öffentlich gerezzter anderer ICE an allen Forts, unabhängig von Edition und Position.",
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
        agendaPoints: 1,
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
        appliesTo: { cardType: "ice", noRezzedIceWithSamePrintedName: true },
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c011",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C011",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
