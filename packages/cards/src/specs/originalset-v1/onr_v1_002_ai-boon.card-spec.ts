import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(214),
    title: "AI Boon",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break sentry subroutine.\n\n[1]: +1 strength.\n\nAt the start of each run, roll a die to determine AI Boon’s strength for that run.",
    localizations: {
      fr: {
        title: "Don de l’IA",
        rulesText:
          "[1]: Neutralisez une routine de Sentinelle.\n\n[1]: +1 en force.\n\nAu début de chaque piratage, lancez un dé pour déterminer la force de « Don de l’IA » pour ce piratage.",
      },
      de: {
        title: "KI-Segen",
        rulesText:
          "[1]: Breche eine Sentry-Subroutine.\n\n[1]: +1 Stärke.\n\nWirf zu Beginn jedes Runs einen Würfel, um die Stärke von KI-Segen für diesen Run zu bestimmen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_002_ai-boon",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "random"],
      numeric: {
        installCost: 12,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "random_die",
        dieSides: 6,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "sentry",
        },
        special: {
          kind: "run_start_random_strength_bonus",
        },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 1,
        },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
      {
        kind: "risk_interpretation",
        risk: "random_run_strength",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_002_ai-boon",
      setId: "originalset-v1",
      collectorNumber: "002",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
