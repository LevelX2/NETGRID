import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(186),
    title: "Airport Locker",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[5], [T]: Search your stack for a program, and install that program, if you can. Shuffle your stack afterwards. You may use this ability during an encounter with a piece of ice.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("search_install_program"),
        actionLabel: "Install a program from the stack",
      },
    ],
    localizations: {
      fr: {
        title: "Consigne d’aéroport",
        rulesText:
          "[5], [T] : cherchez un programme dans votre pile et installez-le si vous le pouvez. Mélangez ensuite votre pile. Vous pouvez utiliser cette capacité pendant une rencontre avec une glace.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("search_install_program"),
            actionLabel: "Installer un programme depuis la pile",
          },
        ],
      },
      de: {
        title: "Flughafenschließfach",
        rulesText:
          "[5], [T]: Durchsuche deinen Stack nach einem Programm und installiere es, wenn möglich. Mische deinen Stack. Auch während einer ICE-Begegnung nutzbar.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("search_install_program"),
            actionLabel: "Programm aus dem Stack installieren",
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
        reference: "onr_proteus_128_airport-locker",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["hidden"],
      numeric: {
        installCost: 0,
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
    abilities: [
      {
        capabilityKey: capabilityKey("search_install_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        additionalTimings: [
          {
            timing: "during_run",
            condition: {
              kind: "current_encounter_ice",
            },
          },
        ],
        costs: [
          {
            kind: "credit",
            amount: 5,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "search_stack_install",
            filter: "program",
            installCost: "normal",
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
        role: "safe_probe_run",
      },
      {
        kind: "strategic_role",
        role: "engine_anchor",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.search.breaker",
      },
      {
        kind: "line_support",
        lineKey: "runner.search.breaker",
        support: "supports",
      },
      {
        kind: "target_preference",
        purpose: "install_best_program_for_current_rig_need_or_encounter",
        preferences: [
          "best_cards_for_current_plan",
          "best_cards_for_current_state",
          "program_breaks_current_ice",
          "program_repairs_missing_coverage",
          "program_affordable_after_install",
          "program_preserves_run_goal",
        ],
        avoid: ["unaffordable_after_install"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_128_airport-locker",
      setId: "proteus",
      collectorNumber: "P128",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
