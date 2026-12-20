import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

/** Canonical active Maintenance Window card. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(634),
    title: "The City Never Sleeps",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Spend an action: Draw 2 cards.",
    flavorText: "Beneath every lit window, someone knew something.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_draw_cards",
        ),
        actionLabel: "Draw 2 cards",
      },
    ],
    localizations: {
      fr: {
        title: "La ville ne dort jamais",
        rulesText:
          "Dépensez une action : Piochez 2 cartes.",
        flavorText: "Sous chaque fenêtre éclairée, quelqu’un savait quelque chose.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_runner_main_draw_cards"),
            actionLabel: "Piocher 2 cartes",
          },
        ],
      },
      de: {
        title: "Die Stadt schläft nie",
        rulesText: "Eine Aktion: Ziehe 2 Karten.",
        flavorText: "Unter jedem beleuchteten Fenster wusste jemand etwas.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_draw_cards",
            ),
            actionLabel: "Ziehe 2 Karten",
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
        reference: "card:mw-r18",
        note: "Original revision 34362292-06a8-4553-9b8d-6d9db88f3fc2; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r18:0ecef101cd1c52ebdfe7425d99c1de353d7af3b0e84df6cf2fd779714cf8bb15",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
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
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_draw_cards",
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
      printingId: "maintenance_window_mw-r18",
      setId: "maintenance-window",
      collectorNumber: "MW-R18",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
