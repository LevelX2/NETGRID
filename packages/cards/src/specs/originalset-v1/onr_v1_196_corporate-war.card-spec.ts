import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(408),
    title: "Corporate War",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If you have [12] or more bits in your pool when you score Corporate War, gain [12]; otherwise, lose all bits.",
    localizations: {
      fr: {
        title: "Guerre des Corpos",
        rulesText:
          "Lorsque vous marquez Guerre des Corpos, si vous avez au moins [12] dans votre réserve, gagnez [12]. Sinon, perdez tous vos crédits.",
      },
      de: {
        title: "Konzernkrieg",
        rulesText:
          "Wenn du diese Agenda wertest, erhältst du 12 Credits, falls du mindestens 12 Credits im Vorrat hast. Andernfalls verlierst du alle Credits in deinem Vorrat.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_196_corporate-war",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["black-ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 3,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey(
        "scored_agenda_score_credit_swing_if_corp_credit_threshold_met",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "score_credit_swing_if_corp_credit_threshold_met",
      threshold: 12,
      gainAmount: 12,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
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
      printingId: "onr_v1_196_corporate-war",
      setId: "originalset-v1",
      collectorNumber: "196",
      rarity: "vital",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
