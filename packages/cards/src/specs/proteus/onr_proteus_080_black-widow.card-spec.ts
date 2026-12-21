import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const selectIceTarget = capabilityKey("select_ice_target");
const breakSentrySubroutine = capabilityKey("break_sentry_subroutine");
const increaseStrength = capabilityKey("increase_strength");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(138),
    title: "Black Widow",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break sentry subroutine.\n\n[2]: +1 strength.\n\nChoose an installed piece of ice when you install Black Widow. Black Widow gets +5 strength during each encounter with that piece of ice.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("select_ice_target"),
        actionLabel: "Choose ICE",
      },
      {
        capabilityKey: capabilityKey("break_sentry_subroutine"),
        actionLabel: "Break a sentry subroutine",
      },
      {
        capabilityKey: capabilityKey("increase_strength"),
        actionLabel: "+1 strength",
      },
    ],
    localizations: {
      fr: {
        title: "Veuve noire",
        rulesText:
          "[1]: Neutralisez une routine de Sentinelle.\n\n[2]: +1 en force.\n\nChoisissez une glace installée lorsque vous installez Veuve noire. Veuve noire gagne +5 en force lors de chaque rencontre avec cette glace.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("select_ice_target"),
            actionLabel: "Choisir une glace",
          },
          {
            capabilityKey: capabilityKey("break_sentry_subroutine"),
            actionLabel: "Neutraliser une routine de Sentinelle",
          },
          {
            capabilityKey: capabilityKey("increase_strength"),
            actionLabel: "+1 en force",
          },
        ],
      },
      de: {
        title: "Schwarze Witwe",
        rulesText:
          "[1]: Breche eine Sentry-Subroutine.\n\n[2]: +1 Stärke.\n\nWähle beim Installieren von Schwarze Witwe ein installiertes ICE. Schwarze Witwe hat bei jeder Begegnung mit diesem ICE +5 Stärke.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("select_ice_target"),
            actionLabel: "ICE auswählen",
          },
          {
            capabilityKey: capabilityKey("break_sentry_subroutine"),
            actionLabel: "Sentry-Subroutine brechen",
          },
          {
            capabilityKey: capabilityKey("increase_strength"),
            actionLabel: "+1 Stärke",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "onr_proteus_080_black-widow" },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["icebreaker", "killer"],
      numeric: {
        installCost: 9,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    installTargetBinding: {
      capabilityKey: selectIceTarget,
      addressability: ["plan", "choice", "quote", "debug"],
      kind: "choose_installed_ice_on_install",
      stores: "selectedCardId",
      visibility: "public",
    },
    icebreakerEncounterStrengthBonus: {
      kind: "against_selected_installed_ice",
      amount: 5,
      visibility: "public",
    },
    icebreakerAbilities: [
      {
        capabilityKey: breakSentrySubroutine,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "ice_subtype", subtype: "sentry" },
        visibility: "public",
      },
      {
        capabilityKey: increaseStrength,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [
      {
        capabilityKey: selectIceTarget,
        annotations: [
          {
            kind: "target_preference",
            purpose: "strength_bonus_vs_chosen_ice",
            preferences: [
              "known_or_rezzed_ice",
              "known_sentry",
              "high_strength_ice",
              "high_break_cost_without_bonus",
              "relevant_server_ice",
            ],
            avoid: [
              "unknown_low_information_target",
              "irrelevant_server_ice",
              "already_cheap_to_break",
            ],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_080_black-widow",
      setId: "proteus",
      collectorNumber: "P080",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
