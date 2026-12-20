import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(196),
    title: "Deck, The",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+1 MU.\n\n[0]: Base link 5.\n\n[1]: +1 link.\n\n(Use only one base link card for each trace attempt made against you. Only one deck can be in play at a time. Trash any older decks.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trace_base_link_five"),
        actionLabel: "Use base link 5",
      },
      {
        capabilityKey: capabilityKey("trace_post_bid_link_plus_one"),
        actionLabel: "+1 link",
      },
    ],
    localizations: {
      fr: {
        title: "Le Deck",
        rulesText:
          "+1 MU.\n\n[0]: Link de base 5.\n\n[1]: +1 Link.\n\n(N’utilisez qu’une seule carte de Link de base par tentative de Trace contre vous. Un seul deck peut être en jeu à la fois. Effacez les decks plus anciens.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_base_link_five"),
            actionLabel: "Utiliser un Link de base de 5",
          },
          {
            capabilityKey: capabilityKey("trace_post_bid_link_plus_one"),
            actionLabel: "+1 Link",
          },
        ],
      },
      de: {
        title: "Das Deck",
        rulesText:
          "+1 MU.\n\n[0]: Basis-Link 5.\n\n[1]: +1 Link.\n\n(Verwende pro Trace-Versuch gegen dich nur eine Basis-Link-Karte. Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_base_link_five"),
            actionLabel: "Basis-Link 5 nutzen",
          },
          {
            capabilityKey: capabilityKey("trace_post_bid_link_plus_one"),
            actionLabel: "+1 Link",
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
        reference: "onr_proteus_138_deck-the",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["base_link", "deck"],
      numeric: {
        installCost: 11,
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
    hardwareDeck: true,
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey("trace_base_link_five"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_base_link_window",
        costs: [
          {
            kind: "credit",
            amount: 0,
          },
        ],
        limit: {
          kind: "one_base_link_card_per_trace_attempt",
          scope: "trace_attempt",
        },
        effects: [
          {
            kind: "use_base_link",
            baseLink: 5,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("trace_post_bid_link_plus_one"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_post_bid_link_window",
        costs: [
          {
            kind: "credit",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "increase_trace_link",
            amount: 1,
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
        role: "trace_defense",
      },
      {
        kind: "plan_role",
        role: "memory_support",
      },
      {
        kind: "plan_role",
        role: "deck_replacement_constraint",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_138_deck-the",
      setId: "proteus",
      collectorNumber: "P138",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
