import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(483),
    title: "TKO 2.0",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[Subroutine] End the run, and Runner forgoes his or her next action.",
    localizations: {
      fr: {
        title: "TKO 2.0",
        rulesText:
          "[Subroutine] Mettez fin au piratage. Le Runner renonce à sa prochaine action.",
      },
      de: {
        title: "TKO 2.0",
        rulesText:
          "[Subroutine] Beende den Run. Der Runner verliert seine nächste Aktion.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_271_tko-2-0",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ap", "knockout", "sentry"],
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
        capabilityKey: capabilityKey(
          "printed_subroutines_end_run_and_runner_forgoes_next_action",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run_and_runner_forgoes_next_action",
        sequence: ["end_the_run", "runner_forgoes_next_action"],
        breakTags: ["knockout"],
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
        roleDetail: "ice_tax_or_lock_piece",
        confidence: "medium",
        rationale:
          "ICE Semantic Review v1: TKO 2.0 bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_end_run_and_runner_forgoes_next_action",
        ),
        annotations: [
          {
            kind: "strategy_support",
            strategyKey: "corp.ice_tax_glacier",
            role: "anchor_evidence",
            roleDetail: "anchor_evidence_corp_ice_runner_action_loss",
            evidenceAnchor: "corp_ice.runner_action_loss",
            confidence: "medium",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_271_tko-2-0",
      setId: "originalset-v1",
      collectorNumber: "271",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
