import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(393),
    title: "The Springboard",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: +1 link. Use this ability only once during each trace attempt, and only after you and the Corp have revealed how much each of you spent.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_post_bid_link_window_increase_trace_link",
        ),
        actionLabel: "+1 link",
      },
    ],
    localizations: {
      fr: {
        title: "Le Tremplin",
        rulesText:
          "[1] : +1 Link. N’utilisez cette capacité qu’une fois par tentative de Trace, et seulement après que vous et la Corpo avez révélé combien chacun a dépensé.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_post_bid_link_window_increase_trace_link",
            ),
            actionLabel: "+1 Link",
          },
        ],
      },
      de: {
        title: "Das Sprungbrett",
        rulesText:
          "[1]: +1 Link. Nur einmal pro Trace, nachdem beide Seiten ihre Gebote aufgedeckt haben.",
        capabilityText: [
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
        reference: "onr_v1_181_the-springboard",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
      numeric: {
        installCost: 0,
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
        limit: {
          kind: "once_per_trace_per_source",
          scope: "source",
        },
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
      printingId: "onr_v1_181_the-springboard",
      setId: "originalset-v1",
      collectorNumber: "181",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
