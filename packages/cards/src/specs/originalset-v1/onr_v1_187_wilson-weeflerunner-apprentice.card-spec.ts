import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(399),
    title: "Wilson, Weeflerunner Apprentice",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once during your turn, you may gain an action only for a run. You cannot spend more than [3] during that run on icebreakers and increasing your link combined.\n\n[T]: Avoid receiving a tag.\n\n[T]: Prevent any amount of meat damage.",
    localizations: {
      fr: {
        title: "Wilson, apprenti Weeflerunner",
        rulesText:
          "Une fois pendant votre tour, vous pouvez gagner une action réservée à un piratage. Pendant ce piratage, vous ne pouvez pas dépenser plus de [3] au total pour utiliser des brise-glaces et augmenter votre Link.\n\n[T] : évitez de recevoir un tag.\n\n[T] : prévenez n’importe quelle quantité de dégâts physiques.",
      },
      de: {
        title: "Wilson, Runner-Lehrling",
        rulesText:
          "Einmal in deinem Zug darfst du eine zusätzliche Aktion nur für einen Run erhalten. Gib in diesem Run höchstens [3] für Icebreaker und die Erhöhung deines Links zusammen aus.\n\n[T]: Vermeide einen Tag.\n\n[T]: Verhindere beliebig viel Fleischschaden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_187_wilson-weeflerunner-apprentice",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    remainingReplacementLongtail: {
      capabilityKey: capabilityKey(
        "remaining_replacement_longtail_run_action_spending_cap",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "run_action_spending_cap",
      actionGain: 1,
      spendingCap: 3,
      appliesTo: ["icebreaker_use", "increase_link"],
      visibility: "public",
    },
    tagPreventionSources: [
      {
        capabilityKey: capabilityKey("tag_prevention_sources_avoid_tag"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "avoid_tag",
        amount: 1,
        cost: {
          kind: "trash_source",
        },
        priority: 130,
        visibility: "public",
      },
    ],
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey(
          "damage_prevention_sources_damage_prevention",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["meat"],
        amount: "all",
        cost: {
          kind: "trash_source",
        },
        priority: 130,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      {
        kind: "plan_role",
        role: "avoid_tags",
      },
      {
        kind: "plan_role",
        role: "survive_meat_damage",
      },
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "runner.survival_defense",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_187_wilson-weeflerunner-apprentice",
      setId: "originalset-v1",
      collectorNumber: "187",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
