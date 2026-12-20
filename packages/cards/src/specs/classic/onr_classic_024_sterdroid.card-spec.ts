import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(28),
    title: "Sterdroid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[3], [T]: Choose a piece of ice. That ice's strength is doubled until end of turn. If this would raise the ice's strength above 10, its strength becomes 10.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("corp_main_double_chosen_ice_strength"),
        actionLabel: "Double the chosen ICE's strength",
      },
      {
        capabilityKey: capabilityKey("during_run_double_chosen_ice_strength"),
        actionLabel: "Double the chosen ICE's strength",
      },
    ],
    localizations: {
      fr: {
        title: "Sterdroid",
        rulesText:
          "[3], [T]: Choisissez une glace. Doublez sa force jusqu’à la fin du tour. Si sa force devait ainsi dépasser 10, elle devient 10 à la place.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "corp_main_double_chosen_ice_strength",
            ),
            actionLabel: "Doubler la force de la glace choisie",
          },
          {
            capabilityKey: capabilityKey(
              "during_run_double_chosen_ice_strength",
            ),
            actionLabel: "Doubler la force de la glace choisie",
          },
        ],
      },
      de: {
        title: "Sterdroid",
        rulesText:
          "[3], [T]: Wähle ein ICE. Verdopple seine Stärke bis zum Ende des Zuges. Würde sie dadurch über 10 steigen, beträgt sie stattdessen 10.",

        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "corp_main_double_chosen_ice_strength",
            ),
            actionLabel: "ICE-Stärke verdoppeln",
          },
          {
            capabilityKey: capabilityKey(
              "during_run_double_chosen_ice_strength",
            ),
            actionLabel: "ICE-Stärke verdoppeln",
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
        reference: "onr_classic_024_sterdroid",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 0,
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
        capabilityKey: capabilityKey("corp_main_double_chosen_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        costs: [
          {
            kind: "credit",
            amount: 3,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "double_chosen_ice_strength_until_end_of_turn",
            target: "chosen_installed_ice",
            maxStrength: 10,
            visibility: "public",
          },
        ],
        timing: "corp_main",
      },
      {
        capabilityKey: capabilityKey("during_run_double_chosen_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        costs: [
          {
            kind: "credit",
            amount: 3,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "double_chosen_ice_strength_until_end_of_turn",
            target: "chosen_installed_ice",
            maxStrength: 10,
            visibility: "public",
          },
        ],
        timing: "corp_during_run",
      },
    ],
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
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "targeted_ice_strength_burst",
        confidence: "medium",
        rationale:
          "Temporary targeted strength boost can increase break cost on a key ICE, but it is not inherently remote-scoring protection.",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "installed_card_trash_cost",
        severity: "high",
      },
      {
        kind: "target_preference",
        purpose: "choose_ice_for_one_shot_strength_double",
        preferences: [
          "current_run_path_relevance",
          "high_strength_ice",
          "high_break_cost_without_bonus",
          "relevant_server_ice",
        ],
        avoid: ["irrelevant_server_ice", "already_cheap_to_break"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_024_sterdroid",
      setId: "classic",
      collectorNumber: "C024",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
