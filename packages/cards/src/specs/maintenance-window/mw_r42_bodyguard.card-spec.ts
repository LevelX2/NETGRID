import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(712),
    title: "Bodyguard",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: Break 1 sentry subroutine.\n2 credits: +2 strength for this encounter.\nOverload: During your run, 1 credit: Prevent the currently resolving ICE effect from trashing 1 other installed program of yours of your choice.\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      de: {
        title: "Leibwächter",
        rulesText:
          "1 Credit: Breche 1 Sentry-Subroutine.\n2 Credits: +2 Stärke für diese Begegnung.\nÜberlastung: Während deines Runs, 1 Credit: Verhindere, dass der gerade auflösende ICE-Effekt 1 anderes eigenes installiertes Programm deiner Wahl trasht.\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "maintenance_window_mw-r42" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-3ef5466e-c86b-4682-92c8-bc5ee3085648:f745aecbfe7ec86fe5ed1dbeea055c6d08ccf4996196bc8c31ce51659fb99811",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker", "killer"],
      numeric: {
        installCost: 4,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "ice_subtype", subtype: "sentry" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 2,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
    trashPreventionSources: [
      {
        capabilityKey: capabilityKey(
          "trash_prevention_sources_prevent_installed_card_trash",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "prevent_installed_card_trash",
        protectsCardTypes: ["program"],
        excludesSelf: true,
        activeOnlyDuring: "own_run",
        eventSourceType: "ice",
        mode: "one_card",
        cost: { kind: "credit", amount: 1 },
        additionalCost: { kind: "enter_maintenance", amount: 1 },
        priority: 118,
        visibility: "public",
      },
    ],
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "protect_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "trash_prevention_sources_prevent_installed_card_trash",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "prevent_program_trash",
            preferences: ["trash_prevention_high_value_program"],
            avoid: ["low_value_program"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r42",
      setId: "maintenance-window",
      collectorNumber: "MW-R42",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
