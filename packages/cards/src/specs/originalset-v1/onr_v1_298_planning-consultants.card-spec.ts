import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(510),
    title: "Planning Consultants",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Look at the top five cards of R&D and arrange them in any order you choose.",
    localizations: {
      fr: {
        title: "Conseillers en planification",
        rulesText:
          "Regardez les cinq cartes du dessus de la R&D et remettez-les dans l’ordre de votre choix.",
      },
      de: {
        title: "Planungsberater",
        rulesText:
          "Sieh dir die obersten fünf Karten von F&E an und ordne sie in beliebiger Reihenfolge.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_298_planning-consultants",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray ops"],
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
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey("corp_utility_corp_rd_top_reorder"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_rd_top_reorder",
      count: 5,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "target_preference",
        purpose: "order_rnd_top_cards_for_near_term_plan",
        preferences: [
          "best_cards_for_current_plan",
          "best_cards_for_current_state",
          "central_or_remote_plan_enabler",
          "protect_agenda_density",
        ],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_298_planning-consultants",
      setId: "originalset-v1",
      collectorNumber: "298",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
