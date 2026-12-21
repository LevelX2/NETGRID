import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(436),
    title: "Bolter Cluster",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[Subroutine] Do 4 net damage.\n[Subroutine] The Runner cannot break any subroutines of the next piece of ice encountered during this run.",
    localizations: {
      fr: {
        title: "Grappe de Bolters",
        rulesText:
          "[Subroutine] Infligez 4 dégâts réseau.\n[Subroutine] Le Runner ne peut neutraliser aucune routine de la prochaine glace qu’il rencontre pendant ce piratage.",
      },
      de: {
        title: "Bolter-Batterie",
        rulesText:
          "[Subroutine] Verursache 4 Netzwerkschaden.\n[Subroutine] Der Runner kann keine Subroutine des nächsten ICE brechen, dem er während dieses Runs begegnet.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_224_bolter-cluster",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ap", "hellbolt", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 7,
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
        capabilityKey: capabilityKey("printed_subroutines_damage_net"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 4,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_prohibit_break_next_ice",
        ),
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
          "v2: 4 Net damage plus Next-ICE-Lock ist ein starker Damage-Payoff.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "next_ice_break_lock_ice",
        confidence: "high",
        rationale: "v2: Präzises Signal statt generischem encounter_tax.",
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
      printingId: "onr_v1_224_bolter-cluster",
      setId: "originalset-v1",
      collectorNumber: "224",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
