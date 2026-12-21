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
      "1 credit: Break 1 sentry subroutine.\n2 credits: +2 strength for this encounter.\nOverload: During your run, 1 credit: Prevent 1 of your installed programs from being trashed.\nMaintenance: 1 action + 2 credits.\n\n(Overload counter: abilities inactive.)",
    localizations: {
      fr: {
        title: "Garde du corps",
        rulesText:
          "1 crédit : neutralisez 1 routine d’une Sentinelle.\n2 crédits : +2 en force pour cette rencontre.\nSurcharge : pendant votre piratage, 1 crédit : empêchez l’effacement de 1 de vos programmes installés.\nMaintenance : 1 action + 2 crédits.\n\n(Pion Surcharge : capacités inactives.)",
      },
      de: {
        title: "Leibwächter",
        rulesText:
          "1 Credit: Brich 1 Wächter-Subroutine.\n2 Credits: +2 Stärke für diese Begegnung.\nÜberlastung: In deinem Run, 1 Credit: Verhindere das Trashen eines deiner installierten Programme.\nWartung: 1 Aktion + 2 Credits.\n\n(Überlastungsmarker: Fähigkeiten inaktiv.)",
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
        installCost: 5,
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
        activeOnlyDuring: "own_run",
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
