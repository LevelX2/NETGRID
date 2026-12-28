import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(554),
    title: "Solo Squad",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“We’re looking out for you.”\nThat was the polite version.",
    rulesText:
      "A: Do 1 meat damage. Use this ability only if Runner is tagged.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("abilities_activated_corp_main_damage"),
        actionLabel: "Do 1 meat damage",
      },
    ],
    localizations: {
      fr: {
        title: "Escouade solo",
        flavorText: "« On veille sur vous. »\nC’était la version polie.",
        rulesText:
          "A: Infligez 1 point de dégâts physiques. N’utilisez cette capacité que si le Runner est tagué.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_damage",
            ),
            actionLabel: "Infliger 1 point de dégâts physiques",
          },
        ],
      },
      de: {
        title: "Solo-Trupp",
        flavorText:
          "„Wir haben Sie im Blick.“\nDas war die freundliche Fassung.",
        rulesText:
          "A: Verursache 1 Fleischschaden. Verwende diese Fähigkeit nur, falls der Runner getaggt ist.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_damage",
            ),
            actionLabel: "1 Fleischschaden verursachen",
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
        reference: "onr_v1_342_solo-squad",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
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
            amount: 1,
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
        role: "remote_asset_pressure",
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
        roleDetail: "tagged_meat_payoff",
        confidence: "medium",
        rationale:
          "Small repeatable tagged meat damage can close games, but needs sustained tag state.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.tag_trace_punish",
        role: "punish_payoff",
        roleDetail: "tagged_meat_payoff",
        confidence: "medium",
        rationale: "Tagged-runner payoff; not a tag source.",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "tactic_interpretation",
        signal: "tag.payoff",
        use: "tag.payoff",
      },
      {
        kind: "tactic_interpretation",
        signal: "punish.payoff",
        use: "punish.payoff",
      },
      {
        kind: "remote_role",
        role: "tag_punish_asset",
        threatLevel: "medium",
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
      printingId: "onr_v1_342_solo-squad",
      setId: "originalset-v1",
      collectorNumber: "342",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
