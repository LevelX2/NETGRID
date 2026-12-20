import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1153),
    title: "Short Development Cycle",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain an action. Draw a card.",
    localizations: {
      de: {
        title: "Kurzer Entwicklungszyklus",
        rulesText: "Erhalte eine Aktion. Ziehe eine Karte.",
      },
      fr: {
        title: "Cycle de développement court",
        rulesText: "Gagnez une action. Piochez une carte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=7",
        note: "RIP-C053; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research"],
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
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("play_gain_action_and_draw"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_actions",
            recipient: "corp",
            amount: 1,
            visibility: "public",
          },
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c053",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C053",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
