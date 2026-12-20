import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(60),
    title: "Charity Takeover",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [9] and 1 Bad Publicity point. If the Corp has 7 or more Bad Publicity points, it loses the game, even if it fulfills victory conditions at the same time.",
    localizations: {
      fr: {
        title: "Rachat caritatif",
        rulesText:
          "Gagnez [9] et 1 point de mauvaise publicité. Si la Corpo totalise 7 points de mauvaise publicité ou plus, elle perd la partie, même si elle remplit en même temps les conditions de victoire.",
      },
      de: {
        title: "Stiftungsübernahme",
        rulesText:
          "Erhalte [9] und 1 Punkt schlechte Publicity. Hat die Korp 7 oder mehr Punkte schlechte Publicity, verliert sie das Spiel, selbst wenn sie zugleich die Siegbedingungen erfüllt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_002_charity-takeover",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["bad_publicity", "black_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 1,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      on_score: [
        {
          kind: "gain_credits",
          recipient: "corp",
          amount: 9,
          visibility: "public",
        },
        {
          kind: "add_bad_publicity",
          amount: 1,
          visibility: "public",
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "corp_score_agenda",
      },
      {
        kind: "plan_role",
        role: "score_next_turn",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "strategic_exchange",
        exchange: "credits_for_bad_publicity",
      },
      {
        kind: "risk_interpretation",
        risk: "bad_publicity_loss_condition",
        severity: "high",
        rationale:
          "Scoring adds Bad Publicity and loses immediately at seven or more, even if a victory condition is reached simultaneously.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_002_charity-takeover",
      setId: "proteus",
      collectorNumber: "P002",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
