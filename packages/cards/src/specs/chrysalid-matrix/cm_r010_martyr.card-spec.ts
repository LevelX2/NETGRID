import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1047),
    title: "Martyr",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2]: Break sentry subroutine.\n[1]: +1 strength.\n[1]: Prevent up to 1 brain damage. Use this ability only during a run; if you do so once or more during that run, put a –1 strength counter on Martyr at the end of that run.\nT: Prevent another installed icebreaker from being trashed. Use this ability only during an encounter with a piece of ice.",
    localizations: {
      fr: {
        title: "Martyr",
        rulesText:
          "[2] : Neutralisez une routine d’une Sentinelle.\n[1] : +1 en force.\n[1] : Prévenez jusqu’à 1 point de dégâts cérébraux. N’utilisez cette capacité que pendant un piratage. Si vous l’utilisez au moins une fois pendant ce piratage, placez un pion −1 en force sur Martyr à la fin de ce piratage.\nT : Empêchez l’effacement d’un autre brise-glace installé. N’utilisez cette capacité que pendant une rencontre avec une glace.",
      },
      de: {
        title: "Märtyrer",
        rulesText:
          "[2]: Brich eine Sentry-Subroutine.\n[1]: +1 Stärke.\n[1]: Verhindere während eines Runs bis zu 1 Hirnschaden. Nutzt du diese Fähigkeit im selben Run ein- oder mehrmals, lege am Ende des Runs genau 1 −1-Stärkemarker auf Märtyrer.\nT: Verhindere während einer ICE-Begegnung, dass ein anderer installierter Icebreaker getrasht wird.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r010--märtyrer--martyr (Chrysalid Matrix 1.1e2, Runner S. 2, Zeile 1, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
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
      strength: { kind: "fixed", value: 1 },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 2 },
        matches: { kind: "ice_subtype", subtype: "sentry" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 1 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey(
          "own_run_paid_core_damage_prevention_penalty",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        activeOnlyDuring: "own_run",
        damageTypes: ["core"],
        amount: 1,
        amountMode: "up_to",
        cost: { kind: "credit", amount: 1 },
        onRunEndAfterUse: {
          kind: "add_source_breaker_strength_penalty",
          amount: 1,
        },
        priority: 120,
        visibility: "public",
      },
    ],
    trashPreventionSources: [
      {
        capabilityKey: capabilityKey(
          "encounter_sacrifice_protect_other_icebreaker",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "prevent_installed_card_trash",
        protectsCardTypes: ["program"],
        protectsProgramSubtype: "icebreaker",
        excludesSelf: true,
        activeOnlyDuring: "ice_encounter",
        mode: "one_card",
        cost: { kind: "trash_source" },
        priority: 120,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "survive_core_damage" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r010",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R010",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
