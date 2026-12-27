import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(231),
    title: "Dropp™",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Break all subroutines of a piece of ice, and end the run.\n\n[1]: +1 strength.",
    flavorText: "Halfway down,\nI remembered the password.",
    localizations: {
      fr: {
        title: "Dropp™",
        rulesText:
          "[0]: Neutralisez toutes les routines d’une glace et mettez fin au piratage.\n\n[1]: +1 en force.",
        flavorText: "À mi-chemin, le mot de passe m’est revenu.",
      },
      de: {
        title: "Absprung",
        rulesText:
          "[0]: Breche alle Subroutinen eines ICE und beende den Run.\n\n[1]: +1 Stärke.",
        flavorText: "Im freien Fall fiel mir\ndas Passwort wieder ein.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_019_dropp",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Dropp-TM",
        note: "Official errata adds the run-ending consequence to the zero-credit break ability.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 4,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 0,
        },
        matches: {
          kind: "any",
        },
        breakTarget: "all_matching_subroutines",
        onUse: [
          {
            kind: "end_run",
          },
        ],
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
      { kind: "plan_role", role: "emergency_breaker" },
      {
        kind: "risk_interpretation",
        risk: "run_ends_on_break",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_019_dropp",
      setId: "originalset-v1",
      collectorNumber: "019",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
