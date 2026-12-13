import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(718),
    title: "Just a Small Favor",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain 1 credit. If you have already completed a normal maintenance action this turn, gain 3 credits instead. Draw 1 card.",
    flavorText:
      "“Just a quick favor,” she had said. She had already paid for the coffee.",
    localizations: {
      de: {
        title: "Nur eine Kleinigkeit",
        rulesText:
          "Erhalte 1 Credit. Falls du in diesem Zug bereits eine normale Wartungsaktion abgeschlossen hast, erhalte stattdessen 3 Credits. Ziehe 1 Karte.",
        flavorText:
          "„Nur kurz helfen“, hatte sie gesagt. Den Kaffee hatte sie schon bezahlt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d0c6cda0-47e2-448f-94c4-a3ca76700379:e43c82432f7dd65353232ebf58af8115b1286e08ef5f52fabbfd7d1ba398f018",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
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
            amount: 1,
            condition: {
              kind: "controller_completed_normal_maintenance",
              amountIfMet: 3,
            },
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
      printingId: "maintenance_window_mw-r48",
      setId: "maintenance-window",
      collectorNumber: "MW-R48",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
