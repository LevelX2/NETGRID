import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(360),
    title: "Access through Alpha",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Base link 9.\n\n(Use only one base link card for each trace attempt made against you.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_base_link_window_use_base_link",
        ),
        actionLabel: "Use base link 9",
      },
    ],
    localizations: {
      fr: {
        title: "Accès par Alpha",
        rulesText:
          "[1] : Link de base 9.\n\n(N’utilisez qu’une carte de Link de base par tentative de Trace à votre encontre.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Utiliser un Link de base de 9",
          },
        ],
      },
      de: {
        title: "Zugang über Alpha",
        rulesText:
          "[1]: Basis-Link 9.\n\n(Verwende pro Trace-Versuch gegen dich nur eine Basis-Link-Karte.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Basis-Link 9 nutzen",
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
        reference: "onr_v1_148_access-through-alpha",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["base link"],
      numeric: {
        installCost: 9,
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
            baseLink: 9,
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
      printingId: "onr_v1_148_access-through-alpha",
      setId: "originalset-v1",
      collectorNumber: "148",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
