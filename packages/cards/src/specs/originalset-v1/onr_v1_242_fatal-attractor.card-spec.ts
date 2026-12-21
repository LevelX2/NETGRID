import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(454),
    title: "Fatal Attractor",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[Subroutine] The next time Runner encounters a piece of ice during the run, do 3 Net damage unless Runner breaks all subroutines of that piece of ice.",
    localizations: {
      fr: {
        title: "Attracteur fatal",
        rulesText:
          "[Subroutine] La prochaine fois que le Runner rencontre une glace pendant ce piratage, infligez-lui 3 dégâts réseau s’il ne neutralise pas toutes les routines de cette glace.",
      },
      de: {
        title: "Tödliche Anziehung",
        rulesText:
          "[Subroutine] Verursache bei der nächsten Begegnung des Runners mit einem ICE während dieses Runs 3 Netzwerkschaden, sofern der Runner nicht alle Subroutinen dieses ICE bricht.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_242_fatal-attractor",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ap", "black ice", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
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
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_next_encounter_unless_fully_break_damage_net",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "next_encounter_unless_fully_break_damage",
        damageType: "net",
        amount: 3,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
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
        kind: "strategy_anchor",
        strategyKey: "corp.ice_tax_glacier",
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
        roleDetail: "net_damage_ice",
        confidence: "medium",
        rationale:
          "ICE Semantic Review v1: Fatal Attractor bestätigt corp.damage_kill nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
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
      printingId: "onr_v1_242_fatal-attractor",
      setId: "originalset-v1",
      collectorNumber: "242",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
