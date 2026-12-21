import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(429),
    title: "Strike Force Kali",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Do 2 meat damage. Use this ability only if Runner is tagged.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("abilities_activated_corp_main_damage"),
        actionLabel: "Do 2 meat damage",
      },
    ],
    localizations: {
      fr: {
        title: "Force d’intervention Kali",
        rulesText:
          "A: Infligez 2 dégâts physiques. N’utilisez cette capacité que si le Runner est tagué.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_damage",
            ),
            actionLabel: "Infliger 2 dégâts physiques",
          },
        ],
      },
      de: {
        title: "Einsatzgruppe Kali",
        rulesText:
          "1 Aktion: Verursache beim Runner 2 Fleischschaden. Nur verwendbar, wenn der Runner mindestens 1 Tag hat.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_damage",
            ),
            actionLabel: "Einsatzgruppe Kali: 2 Fleischschaden verursachen",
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
        reference: "onr_v1_217_strike-force-kali",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 6,
        agendaPoints: 3,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_activated_corp_main_damage"),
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
          kind: "runner_is_tagged",
        },
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "meat",
            amount: 2,
            preventable: true,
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
        role: "score_now",
      },
      {
        kind: "plan_role",
        role: "score_next_turn",
      },
      {
        kind: "strategic_role",
        role: "punish_payoff",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.tag_trace_punish",
      },
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.tag_trace_punish",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "punish_payoff",
        roleDetail: "tagged_meat_damage_payoff",
        confidence: "high",
        rationale:
          "Agenda Semantic Review v1 maps Strike Force Kali to corp.damage_kill as punish_payoff/tagged_meat_damage_payoff.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.tag_trace_punish",
        role: "punish_payoff",
        roleDetail: "tagged_runner_punish_payoff",
        confidence: "high",
        rationale:
          "Agenda Semantic Review v1 maps Strike Force Kali to corp.tag_trace_punish as punish_payoff/tagged_runner_punish_payoff.",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "tactic_interpretation",
        signal: "punish.payoff",
        use: "punish.payoff",
      },
      {
        kind: "tactic_interpretation",
        signal: "tag.payoff",
        use: "tag.payoff",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("abilities_activated_corp_main_damage"),
        annotations: [
          {
            kind: "strategy_support",
            strategyKey: "corp.tag_trace_punish",
            role: "payoff_anchor",
            roleDetail: "payoff_anchor_tag_payoff",
            evidenceAnchor: "tag.payoff",
            confidence: "high",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_217_strike-force-kali",
      setId: "originalset-v1",
      collectorNumber: "217",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
