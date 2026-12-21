import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1224),
    title: "Still Worth Something",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "As an additional cost to play this prep, trash 1 of your installed hardware cards.\nGain 4 credits.\nDraw 1 card.",
    localizations: {
      fr: {
        title: "Ça vaut encore quelque chose",
        rulesText:
          "Comme coût supplémentaire pour jouer cette Préparation, effacez 1 de vos cartes Matériel installées.\nGagnez 4 crédits.\nPiochez 1 carte.",
      },
      de: {
        title: "Hat noch Restwert",
        rulesText:
          "Als zusätzliche Spielkosten trashe 1 deiner installierten Hardwarekarten.\nErhalte 4 Credits.\nZiehe 1 Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-bd8bb9f6-ecdf-4ff9-b851-8d49a82e5d01:b01d98c390657a6e8e2af3c9d935e61ebb8ca744b22786712f45522038449ca1",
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
        capabilityKey: capabilityKey("installed_hardware_cost_income_and_draw"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: {
          kind: "printed",
          additionalClicks: 0,
          additionalInstalledCardTrash: { cardType: "hardware", amount: 1 },
        },
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 4,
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
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "recover_economy" },
      { kind: "strategic_exchange", exchange: "board_or_hand_sacrifice" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r61",
      setId: "maintenance-window",
      collectorNumber: "MW-R61",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
