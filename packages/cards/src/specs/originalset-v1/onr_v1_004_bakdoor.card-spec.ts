import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(216),
    title: "Bakdoor™",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Base link 3.\n\n[2]: +1 link.\nUse only one base link card for each trace attempt made against you.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_base_link_window_use_base_link",
        ),
        actionLabel: "Use base link 3",
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_post_bid_link_window_increase_trace_link",
        ),
        actionLabel: "+1 link",
      },
    ],
    localizations: {
      fr: {
        title: "Bakdoor™",
        rulesText:
          "[0]: Link de base 3.\n\n[2]: +1 Link.\nN’utilisez qu’une seule carte de Link de base par tentative de Trace contre vous.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Utiliser le Link de base 3",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_post_bid_link_window_increase_trace_link",
            ),
            actionLabel: "+1 Link",
          },
        ],
      },
      de: {
        title: "Hintertür",
        rulesText:
          "[0]: Basis-Link 3.\n\n[2]: +1 Link.\nVerwende bei jedem Trace-Versuch gegen dich nur eine einzige Basis-Link-Karte.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Basis-Link 3 nutzen",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_post_bid_link_window_increase_trace_link",
            ),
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
        reference: "onr_v1_004_bakdoor",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["base link"],
      numeric: {
        installCost: 2,
        memoryCost: 2,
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
          "abilities_activated_trace_base_link_window_use_base_link",
        ),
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
            baseLink: 3,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_post_bid_link_window_increase_trace_link",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_post_bid_link_window",
        costs: [
          {
            kind: "credit",
            amount: 2,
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
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_004_bakdoor",
      setId: "originalset-v1",
      collectorNumber: "004",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
