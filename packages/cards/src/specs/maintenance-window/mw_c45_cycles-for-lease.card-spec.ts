import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(706),
    title: "Cycles for Lease",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, gain 2 credits if no run on this fort was successful during the previous Runner turn. Gain nothing before the first Runner turn.",
    flavorText: "The uninterrupted minutes had found a buyer.",
    localizations: {
      de: {
        title: "Rechenzeit zu vermieten",
        rulesText:
          "Zu Beginn deines Zugs erhältst du 2 Credits, falls im vorherigen Runnerzug kein Run auf dieses Fort erfolgreich war. Vor dem ersten Runnerzug erhältst du nichts.",
        flavorText: "Ungestörte Minuten hatten einen Käufer gefunden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d3ed16c0-d271-4aca-802f-32c50d9259a1:bee1542a94c9792481f0b7355520584acbdf32abac6d7571fef5b6e66919b9e5",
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
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      start_of_corp_turn: [
        {
          simultaneousResolution: { kind: "order_independent_between_copies" },
          condition: { kind: "source_fort_no_successful_run_last_runner_turn" },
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
        confidence: "medium",
        rationale:
          "Conditional own-turn income on a protected fort. Economy prices installation and rez as a bounded investment; future payouts never fund current setup.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c45",
      setId: "maintenance-window",
      collectorNumber: "MW-C45",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
