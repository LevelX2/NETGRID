import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(530),
    title: "Department of Truth Enhancement",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Did he really say that?”\n“As of tomorrow, yes.”",
    rulesText:
      "A: Put [3] from the bank on Department of Truth Enhancement.\nA: Take all the bits from Department of Truth Enhancement.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_add_hosted_credits",
        ),
        actionLabel: "Place 3 credits on this card",
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_take_hosted_credits",
        ),
        actionLabel: "Take all hosted credits",
      },
    ],
    localizations: {
      fr: {
        title: "Service d’amélioration de la vérité",
        flavorText: "« Il a vraiment dit ça ? »\n« Dès demain, oui. »",
        rulesText:
          "A: Placez [3] de la banque sur Service d’amélioration de la vérité.\n\nA: Prenez tous les crédits sur Service d’amélioration de la vérité.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_add_hosted_credits",
            ),
            actionLabel: "Placer 3 crédits sur cette carte",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_take_hosted_credits",
            ),
            actionLabel: "Prendre tous les crédits sur cette carte",
          },
        ],
      },
      de: {
        title: "Wahrheitsoptimierung",
        flavorText: "„Hat er das wirklich gesagt?“\n„Ab morgen schon.“",
        rulesText:
          "A: Lege [3] von der Bank auf Department of Truth Enhancement.\n\nA: Nimm alle Credits von Department of Truth Enhancement.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_add_hosted_credits",
            ),
            actionLabel: "3 Credits auf die Karte legen",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_take_hosted_credits",
            ),
            actionLabel: "Alle Credits nehmen",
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
        reference: "onr_v1_318_department-of-truth-enhancement",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 1,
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
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_add_hosted_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "add_hosted_credits",
            target: "source",
            amount: 3,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_take_hosted_credits",
        ),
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
            kind: "take_hosted_credits",
            source: "source",
            recipient: "controller",
            mode: "all",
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
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "support_tool",
        roleDetail: "action_charged_credit_bank",
        confidence: "medium",
        rationale:
          "Action-charged credit bank supports an asset-economy line but is not independently a durable economy engine.",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_318_department-of-truth-enhancement",
      setId: "originalset-v1",
      collectorNumber: "318",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
