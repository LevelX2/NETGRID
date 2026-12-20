import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(197),
    title: "Eurocorpse (TM) Spin Chip",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [2] from the bank on Spin Chip when it is installed. Spin Chip can have an icebreaker installed in it whose MU cost is no greater than 1. Use the bits on Spin Chip only to pay for using this icebreaker during runs. If you use any of these bits, replace them from the bank at the start of your next turn.",
    localizations: {
      fr: {
        title: "Puce Spin Eurocorpse™",
        rulesText:
          "À l’installation, placez [2] de la banque sur Puce Spin Eurocorpse™. Vous pouvez y installer un brise-glace dont le coût en MU ne dépasse pas 1. N’utilisez les crédits de Puce Spin Eurocorpse™ que pour payer l’utilisation de ce brise-glace pendant les piratages. Si vous en utilisez, remettez les crédits dépensés depuis la banque au début de votre prochain tour.",
      },
      de: {
        title: "Eurocorpse-Spin-Chip",
        rulesText:
          "Lege beim Installieren [2] aus der Bank auf Eurocorpse-Spin-Chip. Ein Icebreaker mit höchstens 1 MU darf darin installiert sein. Nutze die Credits nur für diesen Icebreaker während Runs. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_139_eurocorpse-tm-spin-chip",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["chip"],
      numeric: {
        installCost: 6,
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
    hostedProgramCapacity: {
      capacityMu: 1,
      allowedCardTypes: ["program"],
      allowedProgramSubtypes: ["icebreaker"],
      maxHostedPrograms: 1,
      hostedProgramsAreInstalled: true,
      hostLeavesPlayTrashesHosted: true,
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 2,
      counterType: "bit",
      usableFor: ["using_icebreaker_during_run"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
      requireHostedBreakerForIcebreakerUse: true,
    },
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
        purpose: "host_mu_one_icebreaker_for_spin_chip",
        preferences: [
          "hosted_icebreaker_eligible",
          "installed_icebreaker",
          "program_repairs_missing_coverage",
          "breaker_matching_common_problem_ice",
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
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_139_eurocorpse-tm-spin-chip",
      setId: "proteus",
      collectorNumber: "P139",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
