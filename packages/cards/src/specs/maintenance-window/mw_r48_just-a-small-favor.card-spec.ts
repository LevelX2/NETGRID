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
      "Gain 1 credit and draw 1 card. You may then remove the overload counter from one installed card you own and control at no cost.",
    flavorText:
      "“Just a quick favor,” she had said. She had already paid for the coffee.",
    localizations: {
      fr: {
        title: "Juste un petit service",
        rulesText:
          "Gagnez 1 crédit et piochez 1 carte. Vous pouvez ensuite retirer gratuitement le pion Surcharge d’une carte installée dont vous êtes propriétaire et que vous contrôlez.",
        flavorText: "« Un petit service », avait-elle dit. Elle avait déjà payé le café.",
      },
      de: {
        title: "Nur eine Kleinigkeit",
        rulesText:
          "Erhalte 1 Credit und ziehe 1 Karte. Du darfst 1 eigene installierte überlastete Karte kostenlos warten.",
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
            visibility: "public",
          },
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
          { kind: "optional_free_maintenance", visibility: "public" },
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
