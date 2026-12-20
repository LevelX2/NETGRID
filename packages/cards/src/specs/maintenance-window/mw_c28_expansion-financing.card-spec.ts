import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(639),
    title: "The Board Says Yes",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain 18 credits.",
    flavorText: "Nobody had read the blueprints. The projected returns were enough.",
    localizations: {
      fr: {
        title: "Le conseil dit oui",
        rulesText:
          "Gagnez 18 crédits.",
        flavorText: "Personne n’avait lu les plans. Les bénéfices escomptés suffisaient.",
      },
      de: {
        title: "Der Vorstand sagt Ja",
        rulesText: "Erhalte 18 Credits.",
        flavorText: "Niemand hatte die Baupläne gelesen. Die Renditeprognose genügte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c28",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c28:d10bc5a1dcee13c96d8b4a74ddc3914c2dfbf0e1c6eea3f99490cbb16b4e708a",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["transactions"],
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
        credits: 12,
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
            amount: 18,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c28",
      setId: "maintenance-window",
      collectorNumber: "MW-C28",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
