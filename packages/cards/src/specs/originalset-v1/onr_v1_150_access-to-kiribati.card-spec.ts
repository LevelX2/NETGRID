import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(362),
    title: "Access to Kiribati",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Base link 1.\n\n[1]: +1 link.\n\n(Use only one base link card for each trace attempt made against you.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_base_link_window_use_base_link",
        ),
        actionLabel: "Use base link 1",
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
        title: "Accès aux Kiribati",
        rulesText:
          "[1] : Link de base 1.\n\n[1] : +1 Link.\n\n(N’utilisez qu’une carte de Link de base par tentative de Trace à votre encontre.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Utiliser un Link de base de 1",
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
        title: "Zugang nach Kiribati",
        rulesText:
          "[1]: Basis-Link 1.\n\n[1]: +1 Link.\n\n(Verwende pro Trace-Versuch gegen dich nur eine Basis-Link-Karte.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Basis-Link 1 nutzen",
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
        reference: "onr_v1_150_access-to-kiribati",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["base link"],
      numeric: {
        installCost: 1,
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
          "abilities_activated_trace_base_link_window_use_base_link",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_base_link_window",
        costs: [
          {
            kind: "credit",
            amount: 1,
          },
        ],
        limit: {
          kind: "one_base_link_card_per_trace_attempt",
          scope: "trace_attempt",
        },
        effects: [
          {
            kind: "use_base_link",
            baseLink: 1,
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
        role: "trace_bid_support",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_150_access-to-kiribati",
      setId: "originalset-v1",
      collectorNumber: "150",
      rarity: "vital",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
