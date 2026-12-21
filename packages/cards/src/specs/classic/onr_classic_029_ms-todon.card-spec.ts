import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(33),
    title: "MS-todon",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break sentry subroutine.\n\n[1]: +1 strength.\n\nThe first time during each run that you break a sentry subroutine with MS-todon, lose all bits from all stealth cards, if you can, and the Corp gives you a tag.",
    localizations: {
      fr: {
        title: "MS-todon",
        rulesText:
          "[1]: Neutralisez une routine d’une Sentinelle.\n\n[1]: +1 en force.\n\nLa première fois à chaque piratage que vous neutralisez une routine d’une Sentinelle avec MS-todon, perdez, si vous le pouvez, tous les crédits sur toutes vos cartes avec Furtivité, et la Corpo vous donne un tag.",
      },
      de: {
        title: "MS-todon",
        rulesText:
          "[1]: Breche eine Sentry-Subroutine.\n\n[1]: +1 Stärke.\n\nWenn du mit MS-todon erstmals in einem Run eine Sentry-Subroutine brichst, verliere nach Möglichkeit alle Credits auf Karten mit Tarnung und erhalte 1 Tag von der Korp.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_029_ms-todon",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["icebreaker", "killer", "noisy"],
      numeric: {
        installCost: 4,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_sentry_with_tag_stealth_tradeoff"),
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
          kind: "once_per_run_break_tag_and_all_stealth_loss",
        },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("pump_strength_one"),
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
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "self_tag",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "stealth_credit_pool_loss",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_029_ms-todon",
      setId: "classic",
      collectorNumber: "C029",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
