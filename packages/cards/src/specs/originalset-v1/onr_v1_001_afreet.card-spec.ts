import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(213),
    title: "Afreet",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Afreet can host up to 3 MU of programs. Hosted programs use Afreet's hosting capacity instead of Runner MU. All icebreakers hosted on Afreet have their strength reduced by 1. If Afreet leaves play, trash all programs hosted on it.",
    localizations: {
      fr: {
        title: "Ifrit",
        rulesText:
          "« Ifrit » peut héberger jusqu’à 3 MU de programmes. Les programmes hébergés utilisent la capacité d’hébergement d’« Ifrit » plutôt que les MU du Runner. Tous les brise-glaces hébergés sur « Ifrit » ont -1 en force. Si « Ifrit » quitte le jeu, effacez tous les programmes qu’il héberge.",
      },
      de: {
        title: "Afrit",
        rulesText:
          "Afrit kann bis zu 3 MU an Programmen hosten. Diese nutzen seine Hosting-Kapazität statt deiner MU. Gehostete Icebreaker haben 1 Stärke weniger. Verlässt Afrit das Spiel, trashe alle auf ihm gehosteten Programme.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_001_afreet",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["daemon"],
      numeric: {
        installCost: 2,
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
      capacityMu: 3,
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
        kind: "plan_role",
        role: "safe_probe_run",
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
      printingId: "onr_v1_001_afreet",
      setId: "originalset-v1",
      collectorNumber: "001",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
