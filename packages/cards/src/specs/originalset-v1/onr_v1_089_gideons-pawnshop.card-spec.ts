import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(301),
    title: "Gideon’s Pawnshop",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Fifty for the hand.\nTwo hundred for the fingerprints.”",
    rulesText: "Search your heap for a card and bring it into your hand.",
    localizations: {
      fr: {
        title: "Mont-de-piété de Gideon",
        flavorText:
          "« Cinquante pour la main.\nDeux cents pour les empreintes. »",
        rulesText:
          "Cherchez une carte dans votre tas et ajoutez-la à votre main.",
      },
      de: {
        title: "Gideons Pfandhaus",
        flavorText:
          "„Für die Hand gebe ich dir fünfzig.\nFür die Fingerabdrücke zweihundert.“",
        rulesText:
          "Durchsuche deine Ablage nach einer Karte und nimm sie auf deine Hand.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_089_gideons-pawnshop",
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
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_search_trash_to_grip"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "search_trash_to_grip",
            filter: "any_card",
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
        role: "recover_cards",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_search_trash_to_grip"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "generic_heap_recovery",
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
      printingId: "onr_v1_089_gideons-pawnshop",
      setId: "originalset-v1",
      collectorNumber: "089",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
