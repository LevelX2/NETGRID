import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const revealAndInstallProgram = capabilityKey(
  "abilities_activated_during_run_look_top_stack_show_to_corp_then_install_matching",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(255),
    title: "Mystery Box",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Show the top five cards of your stack to the Corp. If any of those cards are programs, trash Mystery Box and then install one of those programs, at no cost. Shuffle your stack afterwards. Use this ability only during a run and only once each run.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_during_run_look_top_stack_show_to_corp_then_install_matching",
        ),
        actionLabel: "Show the top five cards of the stack",
      },
    ],
    localizations: {
      fr: {
        title: "Boîte mystère",
        rulesText:
          "[0]: Montrez à la Corpo les cinq premières cartes de votre pile. Si au moins une est un programme, effacez « Boîte mystère », puis installez gratuitement l’un de ces programmes. Mélangez ensuite votre pile. N’utilisez cette capacité que pendant un piratage et une seule fois par piratage.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_during_run_look_top_stack_show_to_corp_then_install_matching",
            ),
            actionLabel: "Montrer les cinq premières cartes de la pile",
          },
        ],
      },
      de: {
        title: "Wundertüte",
        rulesText:
          "[0]: Zeige der Korp die obersten fünf Karten deines Stacks. Sind Programme darunter, trashe Wundertüte und installiere eines davon kostenlos. Mische danach deinen Stack. Nur während eines Runs, einmal pro Run.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_during_run_look_top_stack_show_to_corp_then_install_matching",
            ),
            actionLabel: "Die obersten fünf Stack-Karten zeigen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_043_mystery-box",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 3,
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
    abilities: [
      {
        capabilityKey: revealAndInstallProgram,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "during_run",
        costs: [],
        limit: {
          kind: "once_per_run_per_source",
          scope: "source",
        },
        effects: [
          {
            kind: "look_top_stack_show_to_corp_then_install_matching",
            count: 5,
            allowedTypes: ["program"],
            installCost: "free",
            trashSourceIfInstalled: true,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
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
        role: "information",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "line_support",
        lineKey: "runner.search.breaker",
        support: "supports",
      },
      {
        kind: "risk_interpretation",
        risk: "top_five_program_whiff",
        severity: "medium",
      },
    ],
    capabilities: [
      {
        capabilityKey: revealAndInstallProgram,
        annotations: [
          {
            kind: "target_preference",
            purpose: "install_best_revealed_program_for_current_plan",
            preferences: [
              "program_repairs_missing_coverage",
              "best_cards_for_current_plan",
              "program_preserves_run_goal",
            ],
            avoid: ["low_value_program", "target_would_break_host_limit"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_043_mystery-box",
      setId: "originalset-v1",
      collectorNumber: "043",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
