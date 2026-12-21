import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1255),
    title: "Sita Link Chip",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "0 credits: Base link 1.\n2 credits: +1 link.\nUse only 1 base link card for each trace attempt made against you.",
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
        title: "Puce de Link Sita",
        rulesText:
          "0 crédit : Link de base 1.\n2 crédits : +1 au Link.\nN’utilisez qu’1 carte de Link de base par tentative de Trace vous visant.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_trace_base_link_window_use_base_link"),
            actionLabel: "Utiliser le Link de base 1",
          },
          {
            capabilityKey: capabilityKey("abilities_activated_trace_post_bid_link_window_increase_trace_link"),
            actionLabel: "+1 au Link",
          },
        ],
      },
      de: {
        title: "Sita Linkchip",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Basislink 1 nutzen",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_post_bid_link_window_increase_trace_link",
            ),
            actionLabel: "+1 Link",
          },
        ],
        rulesText:
          "0 Credits: Basislink 1.\n2 Credits: +1 Link.\nVerwende bei jedem Aufspürversuch gegen dich nur 1 Basislink-Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{ source: "card_text", reference: "mw_r75_diagnostic_chip" }],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["chip", "base link"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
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
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r75",
      setId: "maintenance-window",
      collectorNumber: "MW-R75",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
