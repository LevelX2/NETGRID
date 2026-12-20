import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(637),
    title: "South Ring Exchange",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain 1 credit at the start of each of your turns.",
    flavorText:
      "“Your connection keeps working while you sleep.” — South Ring Bandwidth",
    localizations: {
      fr: {
        title: "Central du périphérique sud",
        rulesText:
          "Gagnez 1 crédit au début de chacun de vos tours.",
        flavorText: "« Votre connexion reste active pendant votre sommeil. » — South Ring Bandwidth",
      },
      de: {
        title: "Börse am Südring",
        rulesText: "Erhalte zu Beginn jedes deiner Züge 1 Credit.",
        flavorText:
          "„Ihr Anschluss arbeitet auch dann, wenn Sie schlafen.“ — Südring Netzhandel",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c17",
        note: "Original revision 7248cb6d-cacc-42fd-936b-4c58115eb097; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c17:fa54430cc992248326d7ac668e133b359797608d40a5b8d1da62982973b35fd6",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node", "transactions"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 5,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      start_of_corp_turn: [
        {
          effects: [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_asset_economy" },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "engine_anchor",
        roleDetail: "installed_economy_engine",
        confidence: "high",
        rationale:
          "Unconditional recurring own-turn credit income. Survival, four-credit setup and bounded payback remain decisions of the Economy owner.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c17",
      setId: "maintenance-window",
      collectorNumber: "MW-C17",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
