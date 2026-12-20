import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(363),
    title: "Aujourd’Oui",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Look at the top five cards of your stack. You may bring any program cards among them into your hand. Pay [1] for each card taken in this way, and show those cards to the Corp. Shuffle your stack.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_look_top_stack_take_matching",
        ),
        actionLabel: "Inspect the top five cards for programs",
      },
    ],
    localizations: {
      fr: {
        title: "Aujourd’Oui",
        rulesText:
          "A: Regardez les cinq cartes du dessus de votre pile. Vous pouvez ajouter à votre main les programmes de votre choix parmi ces cartes. Payez [1] par carte prise de cette façon et montrez ces cartes à la Corpo. Mélangez votre pile.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_look_top_stack_take_matching",
            ),
            actionLabel:
              "Examiner les cinq cartes du dessus pour trouver des programmes",
          },
        ],
      },
      de: {
        title: "Aujourd’Oui",
        rulesText:
          "A: Sieh dir die obersten fünf Karten deines Stacks an. Du darfst beliebig viele Programme darunter auf die Hand nehmen. Bezahle je [1] und zeige sie der Korp. Mische deinen Stack.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_look_top_stack_take_matching",
            ),
            actionLabel: "Oberste fünf Karten nach Programmen durchsuchen",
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
        reference: "onr_v1_151_aujourdoui",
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
            count: 5,
            allowedTypes: ["program"],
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
      {
        kind: "target_preference",
        purpose: "top_five_program_choice",
        preferences: ["program_repairs_missing_coverage"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_151_aujourdoui",
      setId: "originalset-v1",
      collectorNumber: "151",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
