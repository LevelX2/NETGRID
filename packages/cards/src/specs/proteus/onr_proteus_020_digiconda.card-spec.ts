import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const variableRezX = capabilityKey("variable_rez_x");
const netDamageSubroutine = capabilityKey("net_damage_subroutine");
const endTheRunSubroutine = capabilityKey("end_the_run_subroutine");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(78),
    title: "Digiconda",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*Do 2 Net damage.\n*End the run.\n\nPay [X], above the rez cost, when you rez Digiconda. X is Digiconda's strength, and X cannot be greater than 6.",
    capabilityText: [
      { capabilityKey: variableRezX, actionLabel: "Choose X for rez" },
      {
        capabilityKey: netDamageSubroutine,
        actionLabel: "Do 2 net damage",
      },
      {
        capabilityKey: endTheRunSubroutine,
        actionLabel: "End the run",
      },
    ],
    localizations: {
      fr: {
        title: "Digiconda",
        rulesText:
          "*Infligez 2 dégâts réseau.\n*Mettez fin au piratage.\n\nLorsque vous rezzez Digiconda, payez [X] en plus de son coût de rez. X est la force de Digiconda et ne peut pas dépasser 6.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("variable_rez_x"),
            actionLabel: "Choisir X pour le rez",
          },
          {
            capabilityKey: capabilityKey("net_damage_subroutine"),
            actionLabel: "Infliger 2 dégâts réseau",
          },
          {
            capabilityKey: capabilityKey("end_the_run_subroutine"),
            actionLabel: "Mettre fin au piratage",
          },
        ],
      },
      de: {
        title: "Digiconda",
        rulesText:
          "*Verursache 2 Netzwerkschaden.\n*Beende den Run.\n\nBeim Rezzen von Digiconda zahlst du zusätzlich [X]. X ist seine Stärke und höchstens 6.",
        capabilityText: [
          { capabilityKey: variableRezX, actionLabel: "X für den Rez wählen" },
          {
            capabilityKey: netDamageSubroutine,
            actionLabel: "2 Netzwerkschaden verursachen",
          },
          { capabilityKey: endTheRunSubroutine, actionLabel: "Run beenden" },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "onr_proteus_020_digiconda" },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["ap", "sentry", "sword"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "paid_x", minimumStrength: 0, maximumStrength: 6 },
    },
    variableRez: {
      capabilityKey: variableRezX,
      addressability: ["plan", "choice", "quote", "debug"],
      kind: "x_strength",
      additionalCostPerValue: 1,
      minValue: 0,
      maxValue: 6,
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: netDamageSubroutine,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 2,
        preventable: true,
      },
      {
        capabilityKey: endTheRunSubroutine,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      { kind: "strategic_role", role: "tax_tool" },
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "support_tool",
        roleDetail: "net_damage_ice",
        confidence: "low",
        rationale:
          "Two Net damage supports a damage line, but a single expensive ICE is not itself a damage-kill anchor.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "rez_paid_scaling_ice",
        confidence: "medium",
      },
    ],
    capabilities: [
      {
        capabilityKey: variableRezX,
        annotations: [
          {
            kind: "target_preference",
            purpose: "choose_effective_rez_strength_x",
            preferences: [
              "use_choice_option_with_visible_board_payoff",
              "prefer_option_relevant_to_current_run_path",
            ],
            avoid: ["option_with_no_visible_current_payoff"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_020_digiconda",
      setId: "proteus",
      collectorNumber: "P020",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
