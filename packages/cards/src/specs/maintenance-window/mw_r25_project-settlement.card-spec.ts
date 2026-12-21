import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

/** Canonical active Maintenance Window card. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(632),
    title: "For Services Rendered",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain 12 credits.",
    flavorText: "The invoice called it network maintenance. Silence cost extra.",
    localizations: {
      fr: {
        title: "Pour services rendus",
        rulesText:
          "Gagnez 12 crédits.",
        flavorText: "La facture portait la mention « maintenance réseau ». Le silence coûtait plus cher.",
      },
      de: {
        title: "Für geleistete Dienste",
        rulesText: "Erhalte 12 Credits.",
        flavorText: "Die Rechnung nannte es Netzwerkwartung. Das Schweigen kostete extra.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r25",
        note: "Original revision 6b1a0b70-e431-4bb0-9c9c-8e62c30a0b15; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r25:171cda75b43b931726ea22cebb6d1e6789aca9f1ced0b12d76df201f98b87858",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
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
        credits: 7,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_gain_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 12,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r25",
      setId: "maintenance-window",
      collectorNumber: "MW-R25",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
