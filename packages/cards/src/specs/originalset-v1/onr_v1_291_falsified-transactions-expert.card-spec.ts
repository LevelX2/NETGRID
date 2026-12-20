import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(503),
    title: "Falsified-Transactions Expert",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Move up to three advancement counters from one card to another installed card that can be advanced.",
    localizations: {
      fr: {
        title: "Expert en transactions falsifiées",
        rulesText:
          "Déplacez jusqu’à trois pions d’avancement d’une carte vers une autre carte installée qui peut être avancée.",
      },
      de: {
        title: "Transaktionsfälscher",
        rulesText:
          "Verschiebe bis zu drei Entwicklungsmarker von einer Karte auf eine andere installierte Karte, die entwickelt werden kann.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_291_falsified-transactions-expert",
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
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_move_advancement_counters",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "move_advancement_counters",
            source: "chosen_card",
            target: "chosen_installed_advanceable_card",
            maxAmount: 3,
            minimumAmount: 0,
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
        kind: "strategic_role",
        role: "scoring_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.fast_advance",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.fast_advance",
        role: "scoring_tool",
        roleDetail: "advancement_counter_reposition",
        confidence: "high",
        rationale:
          "Operations Semantic Review v2: advancement_counter_transfer / fast_advance.",
      },
      {
        kind: "target_preference",
        purpose: "move_advancement_counters_for_score_conversion",
        preferences: [
          "best_cards_for_current_plan",
          "prefer_option_that_protects_agenda_or_remote_pressure",
        ],
        avoid: ["option_with_no_visible_current_payoff"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_291_falsified-transactions-expert",
      setId: "originalset-v1",
      collectorNumber: "291",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
