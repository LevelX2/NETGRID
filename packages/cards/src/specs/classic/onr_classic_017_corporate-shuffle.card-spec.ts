import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(21),
    title: "Corporate Shuffle",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Draw five cards, then shuffle a card stored in HQ into R&D.\n\nPlaying a double operation costs two consecutive actions this turn instead of one.",
    localizations: {
      fr: {
        title: "Brassage de la Corpo",
        rulesText:
          "Piochez cinq cartes, puis mélangez une carte du HQ dans la R&D.\n\nCe tour-ci, jouer une opération double coûte deux actions consécutives au lieu d’une.",
      },
      de: {
        title: "Konzernrochade",
        rulesText:
          "Ziehe fünf Karten und mische dann eine Karte aus dem HQ in F&E.\n\nDas Ausspielen einer Doppeloperation kostet in diesem Zug zwei aufeinanderfolgende Aktionen statt einer.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_017_corporate-shuffle",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["double"],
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
      capabilityKey: capabilityKey("draw_five_then_shuffle_hq_card"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "draw_corp_cards_then_shuffle_hq_card_into_rd",
      drawCount: 5,
      playCost: {
        kind: "printed",
        additionalClicks: 1,
      },
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "tactic_interpretation",
        signal: "draw.card",
        use: "draw.card",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "low",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("draw_five_then_shuffle_hq_card"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "choose_hq_card_shuffle_into_rnd",
            preferences: ["lowest_near_term_value", "protect_agenda_density"],
            avoid: ["next_turn_required_card"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_017_corporate-shuffle",
      setId: "classic",
      collectorNumber: "C017",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
