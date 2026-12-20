import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(387),
    title: "Ronin Around",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Look at the top five cards of your stack. You may bring any hardware cards among them into your hand. Pay [1] for each card taken in this way, and show those cards to the Corp. Shuffle the rest back into your stack.\n\nA, [2]: Expose any installed card.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_look_top_stack_take_matching",
        ),
        actionLabel: "Inspect the top five cards for hardware",
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_expose_installed_card",
        ),
        actionLabel: "Expose an installed card",
      },
    ],
    localizations: {
      fr: {
        title: "Un rōnin en vadrouille",
        rulesText:
          "A: Regardez les cinq cartes du dessus de votre pile. Vous pouvez prendre en main les cartes de matériel de votre choix parmi ces cartes. Payez [1] par carte prise de cette façon et montrez ces cartes à la Corpo. Mélangez les cartes restantes dans votre pile.\n\nA, [2] : exposez une carte installée de votre choix.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_look_top_stack_take_matching",
            ),
            actionLabel:
              "Examiner les cinq cartes du dessus pour trouver du matériel",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_expose_installed_card",
            ),
            actionLabel: "Exposer une carte installée",
          },
        ],
      },
      de: {
        title: "Ronin auf Tour",
        rulesText:
          "A: Sieh dir die obersten fünf Karten deines Stacks an. Du darfst beliebig viele Hardwarekarten darunter auf die Hand nehmen. Bezahle je [1] und zeige sie der Korp. Mische den Rest in deinen Stack.\n\nA, [2]: Decke eine installierte Karte auf.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_look_top_stack_take_matching",
            ),
            actionLabel: "Oberste fünf Karten nach Hardware durchsuchen",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_expose_installed_card",
            ),
            actionLabel: "Installierte Karte aufdecken",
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
        reference: "onr_v1_175_ronin-around",
      },
      {
        source: "project_ruling",
        reference: "Netrunner Errata 1.70: Ronin Around (installed cards only)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
      numeric: {
        installCost: 3,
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
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_look_top_stack_take_matching",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "look_top_stack_take_matching",
            count: 5,
            allowedTypes: ["hardware"],
            costPerTaken: 1,
            revealTakenToCorp: true,
            shuffleRemainder: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_expose_installed_card",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
          {
            kind: "credit",
            amount: 2,
          },
        ],
        effects: [
          {
            kind: "expose_installed_card",
            target: "chosen_installed_corp_card",
            scope: "any_installed",
            visibility: "public",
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
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_look_top_stack_take_matching",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "top_five_hardware_choice",
            preferences: [
              "best_cards_for_current_plan",
              "best_cards_for_current_state",
              "central_or_remote_plan_enabler",
            ],
            avoid: ["insufficient_post_payment_reserve"],
          },
        ],
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_expose_installed_card",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "expose_relevant_installed_corp_card",
            preferences: [
              "unknown_or_unrezzed_corp_card",
              "server_relevant_to_current_plan",
            ],
            avoid: [
              "already_known_or_rezzed_card",
              "low_information_value_target",
            ],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_175_ronin-around",
      setId: "originalset-v1",
      collectorNumber: "175",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
