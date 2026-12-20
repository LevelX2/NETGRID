import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(11),
    title: "Brain Drain",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "*Roll a die. On a 1, do 3 brain damage.",
    localizations: {
      fr: {
        title: "Drainage cérébral",
        rulesText: "*Lancez un dé. Sur un 1, infligez 3 dégâts cérébraux.",
      },
      de: {
        title: "Hirnentzug",
        rulesText: "*Wirf einen Würfel. Bei einer 1: Verursache 3 Hirnschaden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_007_brain-drain",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["sentry", "black_ice", "ap"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_random_brain_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "random_damage",
        dieFaces: 6,
        damageOnResults: [1],
        damageType: "brain",
        amount: 3,
        preventable: true,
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
        role: "punish_payoff",
      },
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "punish_payoff",
        roleDetail: "random_brain_damage_ice",
        confidence: "medium",
        rationale:
          "v2: 3 Brain damage ist stark, aber nur auf Würfelwurf 1; random outcome senkt Confidence.",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_007_brain-drain",
      setId: "classic",
      collectorNumber: "C007",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
