import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1164),
    title: "Microkernal",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance Microkernal before and after you rez it.\n\nMicrokernal advancement counter: Draw 2 cards.",
    localizations: {
      de: {
        title: "Microkernal",
        rulesText:
          "Du darfst Microkernal vor und nach dem Rezzen entwickeln.\n\nEntferne 1 Entwicklungsmarker von Microkernal: Ziehe 2 Karten.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("spend_advancement_to_draw"),
            actionLabel: "1 Entwicklungsmarker für 2 Karten ausgeben",
          },
        ],
      },
      fr: {
        title: "Micronoyau",
        rulesText:
          "Vous pouvez avancer Micronoyau avant et après son rez.\n\nRetirez 1 pion Avancement de Micronoyau : Piochez 2 cartes.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("spend_advancement_to_draw"),
            actionLabel: "Dépenser 1 pion Avancement pour piocher 2 cartes",
          },
        ],
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey("spend_advancement_to_draw"),
        actionLabel: "Spend 1 advancement counter to draw 2 cards",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=8",
        note: "RIP-C064; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    advanceable: {
      while: "installed_before_and_after_rez",
    },
    abilities: [
      {
        capabilityKey: capabilityKey("spend_advancement_to_draw"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        costs: [
          {
            kind: "advancement_counter",
            amount: 1,
            source: "source",
          },
        ],
        condition: {
          kind: "source_has_advancement_counters",
          minimum: 1,
        },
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
      printingId: "repeat_intrusion_patterns_rip-c064",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C064",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
