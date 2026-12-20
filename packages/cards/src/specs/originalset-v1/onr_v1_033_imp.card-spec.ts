import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(245),
    title: "Imp",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Imp can have up to 2 MU of programs installed in it. All icebreakers installed in this way have their strength reduced by 1. If IMP leaves play, trash all programs installed in it.",
    localizations: {
      fr: {
        title: "Diablotin",
        rulesText:
          "Vous pouvez installer jusqu’à 2 MU de programmes sur « Diablotin ». Tous les brise-glaces ainsi installés ont -1 en force. Si « Diablotin » quitte le jeu, effacez tous les programmes qui y sont installés.",
      },
      de: {
        title: "Wicht",
        rulesText:
          "Wicht kann bis zu 2 MU an Programmen hosten. So installierte Icebreaker haben 1 Stärke weniger. Verlässt Wicht das Spiel, trashe alle auf ihm gehosteten Programme.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_033_imp",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["daemon"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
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
    hostedProgramCapacity: {
      capacityMu: 2,
      allowedCardTypes: ["program"],
      hostedProgramsAreInstalled: true,
      hostLeavesPlayTrashesHosted: true,
    },
    hostedProgramModifiers: [
      {
        appliesTo: "hosted_icebreakers",
        kind: "icebreaker_strength",
        operation: "reduce",
        amount: 1,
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
        kind: "target_preference",
        purpose: "choose_hosted_program",
        preferences: [
          "best_cards_for_current_plan",
          "program_preserves_run_goal",
          "program_repairs_missing_coverage",
          "low_mu_program",
        ],
        avoid: [
          "target_would_break_host_limit",
          "critical_rig_or_survival_card",
        ],
      },
      {
        kind: "risk_interpretation",
        risk: "host_leaves_play_trashes_hosted_programs",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "hosted_icebreaker_strength_loss",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_033_imp",
      setId: "originalset-v1",
      collectorNumber: "033",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
