import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(10),
    title: "Bolter Swarm",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*Do 4 Net damage.\n*Runner cannot break any subroutines on the next piece of ice encountered during this run.\n\nIf Runner has used a noisy icebreaker during this run, the cost to rez Bolter Swarm is reduced by [5].",
    localizations: {
      fr: {
        title: "Essaim de Bolters",
        rulesText:
          "*Infligez 4 dégâts réseau.\n*Le Runner ne peut neutraliser aucune routine de la prochaine glace qu’il rencontre pendant ce piratage.\n\nSi le Runner a utilisé un brise-glace bruyant pendant ce piratage, réduisez de [5] le coût de rez d’« Essaim de Bolters ».",
      },
      de: {
        title: "Bolter-Schwarm",
        rulesText:
          "*Verursache 4 Netzwerkschaden.\n*Der Runner kann keine Subroutine des nächsten ICE brechen, dem er während dieses Runs begegnet.\n\nDie Rezkosten von Bolter-Schwarm sinken um [5], wenn der Runner in diesem Run einen auffälligen Icebreaker genutzt hat.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_006_bolter-swarm",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["sentry", "ap", "hellbolt", "sleepy"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 8,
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
    selfRezCostModifiers: [
      {
        kind: "self_rez_cost_reduction_during_run_after_noisy_icebreaker",
        amount: 5,
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_net_damage_4"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 4,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("subroutine_prohibit_break_next_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "prohibit_break_next_ice",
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
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.damage_kill",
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
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "punish_payoff",
        roleDetail: "net_damage_run_lock_ice",
        confidence: "high",
        rationale:
          "ICE Semantic Review v1: Bolter Swarm bestätigt corp.damage_kill nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "next_ice_break_lock_ice",
        confidence: "high",
        rationale:
          "ICE Semantic Review v1: Bolter Swarm bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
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
      printingId: "onr_classic_006_bolter-swarm",
      setId: "classic",
      collectorNumber: "C006",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
