import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(
      526,
    ),
    title: "Corporate Negotiating Center",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of each of your turns, gain [1] for each agenda card stored in HQ that you show to Runner.",
    localizations: {
      fr: {
        title: "Centre de négociation de la Corpo",
        rulesText:
          "Au début de chacun de vos tours, gagnez [1] pour chaque Agenda du HQ que vous montrez au Runner.",
      },
      de: {
        title: "Konzernverhandlungszentrum",
        rulesText:
          "Zu Beginn jedes eigenen Zuges erhältst du [1] für jede Agenda in HQ, die du dem Runner zeigst.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_314_corporate-negotiating-center",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      start_of_corp_turn: [
        {
          effects: [
            {
              kind: "show_hq_agendas_for_credits",
              creditPerAgenda: 1,
              visibility: "hidden_info_barrier",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_asset_economy",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.asset_economy",
      },
      {
        kind: "remote_role",
        role: "asset_economy",
        threatLevel: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
      {
        kind: "strategic_exchange",
        exchange: "credits_for_hq_agenda_information",
      },
      {
        kind: "target_preference",
        purpose: "show_hq_agendas_for_needed_credits",
        preferences: [
          "already_public_or_low_information_value_agenda",
          "minimum_cards_for_current_credit_need",
        ],
        avoid: [
          "unrevealed_matchpoint_agenda_under_hq_pressure",
          "reveal_beyond_current_credit_need",
        ],
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_314_corporate-negotiating-center",
      setId: "originalset-v1",
      collectorNumber: "314",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
