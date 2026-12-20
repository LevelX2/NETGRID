import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(638),
    title: "We Call It Efficiency",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, gain 3 credits.\n\nThe first time each turn you overload one of your cards, gain 2 credits.",
    flavorText: "The report said: growth.",
    localizations: {
      fr: {
        title: "On appelle ça l’efficacité",
        rulesText:
          "Lorsque vous marquez cet Agenda, gagnez 3 crédits.\n\nLa première fois que vous surchargez une de vos cartes à chaque tour, gagnez 2 crédits.",
        flavorText: "Le rapport disait : croissance.",
      },
      de: {
        title: "Wir nennen das Effizienz",
        rulesText:
          "Wenn du diese Agenda wertest, erhalte 3 Credits.\n\nDas erste Mal in jedem Zug, wenn du eine deiner Karten überlastest, erhalte 2 Credits.",
        flavorText: "Im Bericht stand: Wachstum.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c02",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c02:21546f2d3092224a697359e60b4451a03904c07f582c9b8218d52dc055c54103",
      },
      {
        source: "project_ruling",
        reference:
          "docs/architecture/card-rules/maintenance-window-pilot-contract.md#wir-nennen-das-effizienz",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("scored_agenda_gain_credits_on_score"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "gain_credits_on_score",
      recipient: "corp",
      amount: 3,
      visibility: "public",
    },
    maintenanceEntryCreditReward: {
      capabilityKey: capabilityKey("maintenance_entry_credit_reward"),
      addressability: ["plan", "quote", "debug"],
      availability: "corp_scored",
      trigger: "first_own_maintenance_entry_each_turn",
      amount: 2,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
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
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c02",
      setId: "maintenance-window",
      collectorNumber: "MW-C02",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
