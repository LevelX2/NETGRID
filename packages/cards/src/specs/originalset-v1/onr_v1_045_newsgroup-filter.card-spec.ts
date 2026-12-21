import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(257),
    title: "Newsgroup Filter",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "A: Gain [2].",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_gain_credits",
        ),
        actionLabel: "Gain 2 credits",
      },
    ],
    localizations: {
      fr: {
        title: "Filtre de groupes de discussion",
        rulesText: "A: Gagnez [2].",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_gain_credits",
            ),
            actionLabel: "Gagner 2 crédits",
          },
        ],
      },
      de: {
        title: "Newsgroup-Filter",
        rulesText: "A: Erhalte [2].",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_gain_credits",
            ),
            actionLabel: "2 Credits nehmen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_045_newsgroup-filter",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 5,
        memoryCost: 2,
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
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_gain_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_045_newsgroup-filter",
      setId: "originalset-v1",
      collectorNumber: "045",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
