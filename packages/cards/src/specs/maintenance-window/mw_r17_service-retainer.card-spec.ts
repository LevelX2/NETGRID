import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(625),
    title: "A Few Good Clients",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain 1 credit at the start of each of your turns.",
    flavorText:
      "The man with the corporate badge always came after closing. He paid cash.",
    localizations: {
      fr: {
        title: "Quelques bons clients",
        rulesText:
          "Gagnez 1 crédit au début de chacun de vos tours.",
        flavorText: "L’homme au badge de la Corpo venait toujours après la fermeture. Il payait en liquide.",
      },
      de: {
        title: "Ein paar gute Kunden",
        rulesText: "Erhalte zu Beginn jedes deiner Züge 1 Credit.",
        flavorText:
          "Der Mann mit dem Konzernabzeichen kam immer nach Ladenschluss. Er zahlte bar.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "maintenance_window_pilot_005_service-retainer",
      },
      {
        source: "project_ruling",
        reference: "maintenance-window-pilot-contract",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r17:64b8e884c49b87c497b00c8670fbce0aa047dd3043b4618ada4e249535225bc2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["connection"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    lifecycle: {
      start_of_runner_turn: [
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
      { kind: "plan_role", role: "recover_economy" },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      { kind: "value_interpretation", axis: "economy", rating: "medium" },
      { kind: "risk_interpretation", risk: "slow_payback", severity: "high" },
      {
        kind: "risk_interpretation",
        risk: "resource_trash_before_break_even",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "liquidity_delay",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_pilot_005_service-retainer",
      setId: "maintenance-window",
      collectorNumber: "MW-R17",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
