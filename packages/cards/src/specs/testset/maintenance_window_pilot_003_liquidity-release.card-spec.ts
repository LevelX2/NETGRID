import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(623),
    title: "Liquidity Release",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "When you score Liquidity Release, gain 3 credits.",
    localizations: {
      de: {
        title: "Liquiditätsfreigabe",
        rulesText: "Wenn du Liquiditätsfreigabe wertest, erhalte 3 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "maintenance_window_pilot_003_liquidity-release",
      },
      {
        source: "project_ruling",
        reference: "maintenance-window-pilot-contract",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c02:911d8c67369d8565eaf9c1fdb3c1bd7f5589fe5e25f48af5b434975918df268f",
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
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("scored_agenda_gain_credits_on_score"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "gain_credits_on_score",
      recipient: "corp",
      amount: 3,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_scoring_remote" },
      { kind: "plan_role", role: "score_next_turn" },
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
      printingId: "maintenance_window_pilot_003_liquidity-release",
      setId: "testset",
      collectorNumber: "MW-P003",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
