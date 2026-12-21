import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1215),
    title: "Bio-Status Implants",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "[T]: Draw two cards.",
    localizations: {
      de: {
        title: "Bio-Status-Implantate",
        rulesText: "[T]: Ziehe 2 Karten.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_to_draw"),
            actionLabel: "Diese Karte trashen, um 2 Karten zu ziehen",
          },
        ],
      },
      fr: {
        title: "Implants de suivi biologique",
        rulesText: "[T] : Piochez deux cartes.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_to_draw"),
            actionLabel: "Effacer cette carte pour piocher 2 cartes",
          },
        ],
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey("trash_to_draw"),
        actionLabel: "Trash to draw 2 cards",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=5",
        note: "RIP-R038; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cybernetics"],
      numeric: {
        installCost: 0,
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
    },
    abilities: [
      {
        capabilityKey: capabilityKey("trash_to_draw"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_paid",
        costs: [
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r038",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R038",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
