import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const searchStackToGrip = capabilityKey(
  "abilities_on_play_search_stack_to_grip",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(311),
    title: "Mantis, Fixer-at-Large",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Search your stack for a card, and bring it into your hand.\nReshuffle your stack afterwards.",
    localizations: {
      fr: {
        title: "Mantis, intermédiaire indépendant",
        rulesText:
          "Cherchez une carte dans votre pile et ajoutez-la à votre main.\nMélangez ensuite votre pile.",
      },
      de: {
        title: "Mantis, freie Vermittlerin",
        rulesText:
          "Durchsuche deinen Stack nach einer Karte und nimm sie auf deine Hand.\nMische danach deinen Stack.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_099_mantis-fixer-at-large",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 3,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: searchStackToGrip,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "any_card",
            revealToCorp: false,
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
        role: "draw_for_answers",
      },
    ],
    capabilities: [
      {
        capabilityKey: searchStackToGrip,
        annotations: [
          {
            kind: "target_preference",
            purpose: "generic_stack_search",
            preferences: [
              "best_cards_for_current_plan",
              "best_cards_for_current_state",
            ],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_099_mantis-fixer-at-large",
      setId: "originalset-v1",
      collectorNumber: "099",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
