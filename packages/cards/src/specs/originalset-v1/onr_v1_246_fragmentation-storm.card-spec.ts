import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(458),
    title: "Fragmentation Storm",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[Subroutine] Trace 4 - If trace is successful, end the run and trash a program, and Runner cannot run again until Runner takes an action to pay [1].",
    localizations: {
      fr: {
        title: "Tempête de fragmentation",
        rulesText:
          "[Subroutine] Trace 4 - Si la Trace réussit, mettez fin au piratage et effacez un programme. Le Runner ne peut plus effectuer de piratage avant d’avoir consacré une action à payer [1].",
      },
      de: {
        title: "Fragmentierungssturm",
        rulesText:
          "[Subroutine] Trace 4 – Beende bei erfolgreichem Trace den Run und trashe ein Programm. Der Runner kann keinen weiteren Run durchführen, bis er eine Aktion ausgibt und [1] bezahlt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_246_fragmentation-storm",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["flatline", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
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
        capabilityKey: capabilityKey("printed_subroutines_trace"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace",
        onSuccess: [
          {
            kind: "end_run",
            visibility: "public",
          },
          {
            kind: "trash_program",
            target: "installed_runner_program",
            visibility: "public",
          },
          {
            kind: "runner_run_lock_until_action_paid",
            amount: 1,
            visibility: "public",
          },
        ],
        traceLimit: 4,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "defend_server",
      },
      {
        kind: "plan_role",
        role: "program_pressure",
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
        roleDetail: "run_lock_ice",
        confidence: "high",
        rationale:
          "ICE Semantic Review v1: Fragmentation Storm bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_246_fragmentation-storm",
      setId: "originalset-v1",
      collectorNumber: "246",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
