import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(249),
    title: "Japanese Water Torture",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Break wall subroutine.\n\n[X]: +X strength, and forgo your next X actions.",
    localizations: {
      fr: {
        title: "Torture japonaise à l’eau",
        rulesText:
          "[0]: Neutralisez une routine de Mur.\n\n[X]: +X en force, et renoncez à vos X prochaines actions.",
      },
      de: {
        title: "Steter Tropfen",
        rulesText:
          "[0]: Breche eine Wall-Subroutine.\n\n[X]: +X Stärke und setze deine nächsten X Aktionen aus.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_037_japanese-water-torture",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 7,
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
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 0,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "wall",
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
        variableAmount: {
          kind: "paid_amount",
          min: 1,
        },
        consequences: [
          {
            kind: "lose_future_clicks",
            amountPerStrength: 1,
          },
        ],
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
        risk: "variable_future_action_debt",
        severity: "high",
        rationale:
          "Each chosen point of pump strength also forgoes one future action.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_037_japanese-water-torture",
      setId: "originalset-v1",
      collectorNumber: "037",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
