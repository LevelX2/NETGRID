import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(381),
    title: "N.E.T.O.",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Look at the top four cards of your stack. You may bring any prep or resource cards among them into your hand. Pay [1] for each card taken in this way, and show those cards to the Corp. Shuffle the rest back into your stack.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_look_top_stack_take_matching",
        ),
        actionLabel: "Inspect the top four cards for preps and resources",
      },
    ],
    localizations: {
      fr: {
        title: "N.E.T.O.",
        rulesText:
          "A: Regardez les quatre cartes du dessus de votre pile. Vous pouvez prendre en main les préparations ou ressources de votre choix parmi ces cartes. Payez [1] par carte prise de cette façon et montrez ces cartes à la Corpo. Mélangez les cartes restantes dans votre pile.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_look_top_stack_take_matching",
            ),
            actionLabel:
              "Examiner les quatre cartes du dessus pour trouver des préparations et des ressources",
          },
        ],
      },
      de: {
        title: "N.E.T.O.",
        rulesText:
          "A: Sieh dir die obersten vier Karten deines Stacks an. Du darfst beliebig viele Preps und Ressourcen darunter auf die Hand nehmen. Bezahle je [1] und zeige sie der Korp. Mische den Rest in deinen Stack.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_look_top_stack_take_matching",
            ),
            actionLabel:
              "Oberste vier Karten nach Preps und Ressourcen durchsuchen",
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
        reference: "onr_v1_169_n-e-t-o",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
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
            count: 4,
            allowedTypes: ["event", "resource"],
            costPerTaken: 1,
            revealTakenToCorp: true,
            shuffleRemainder: true,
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
        role: "draw_for_answers",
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
            purpose: "top_four_prep_or_resource_choice",
            preferences: [
              "best_cards_for_current_plan",
              "best_cards_for_current_state",
            ],
            avoid: ["insufficient_post_payment_reserve"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_169_n-e-t-o",
      setId: "originalset-v1",
      collectorNumber: "169",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
