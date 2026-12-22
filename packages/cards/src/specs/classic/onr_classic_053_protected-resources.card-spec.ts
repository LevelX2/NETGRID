import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(57),
    title: "Protected Resources",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Move any number of credits from your credit pool to Protected Resources.\n\nA: Move any number of credits from Protected Resources to your credit pool.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("deposit_hosted_credits"),
        actionLabel: "Store credits",
      },
      {
        capabilityKey: capabilityKey("withdraw_hosted_credits"),
        actionLabel: "Withdraw credits",
      },
    ],
    localizations: {
      fr: {
        title: "Réserves protégées",
        rulesText:
          "[1] : Transférez autant de crédits que vous le souhaitez de votre réserve vers Réserves protégées.\n\nA: Transférez autant de crédits que vous le souhaitez de Réserves protégées vers votre réserve.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("deposit_hosted_credits"),
            actionLabel: "Mettre des crédits en réserve",
          },
          {
            capabilityKey: capabilityKey("withdraw_hosted_credits"),
            actionLabel: "Retirer des crédits de la réserve",
          },
        ],
      },
      de: {
        title: "Geschützte Reserven",
        rulesText:
          "[1]: Verschiebe beliebig viele Credits aus deinem Vorrat auf „Geschützte Reserven“.\n\nA: Verschiebe beliebig viele Credits von „Geschützte Reserven“ in deinen Vorrat.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("deposit_hosted_credits"),
            actionLabel: "Credits einlagern",
          },
          {
            capabilityKey: capabilityKey("withdraw_hosted_credits"),
            actionLabel: "Credits entnehmen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_053_protected-resources",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["transactions"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 8,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("deposit_hosted_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        costs: [
          {
            kind: "credit",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "transfer_hosted_credits",
            direction: "controller_to_source",
            amount: {
              kind: "x_value",
              min: 1,
            },
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("withdraw_hosted_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        condition: {
          kind: "source_has_hosted_credits",
        },
        effects: [
          {
            kind: "transfer_hosted_credits",
            direction: "source_to_controller",
            amount: {
              kind: "x_value",
              min: 1,
            },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_asset_economy",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.asset_economy",
        support: "supports",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_053_protected-resources",
      setId: "classic",
      collectorNumber: "C053",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
