import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(394),
    title: "Submarine Uplink",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Base link 4.\n\n[1]: +1 link.\n\nYou may use Submarine Uplink only during a run. Using Submarine Uplink ends the run after the current encounter ends.\n\n(Use only one base link card for each trace attempt made against you.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_trace_base_link_window_use_base_link",
        ),
        actionLabel: "Use base link 4",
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
        title: "Liaison sous-marine",
        rulesText:
          "[0] : Link de base 4.\n\n[1] : +1 Link.\n\nVous ne pouvez utiliser Liaison sous-marine que pendant un piratage. Son utilisation met fin au piratage à l’issue de la rencontre en cours.\n\n(N’utilisez qu’une carte de Link de base par tentative de Trace à votre encontre.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Utiliser un Link de base de 4",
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
        title: "U-Boot-Uplink",
        rulesText:
          "[0]: Basis-Link 4.\n\n[1]: +1 Link.\n\nNur während eines Runs nutzbar. Die Verwendung beendet den Run nach der aktuellen Begegnung.\n\n(Verwende pro Trace-Versuch gegen dich nur eine Basis-Link-Karte.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_trace_base_link_window_use_base_link",
            ),
            actionLabel: "Basis-Link 4 nutzen",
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
        reference: "onr_v1_182_submarine-uplink",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Submarine Uplink",
        note: "Official errata replaces the original jack-out wording with ending the run after the current encounter.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["base-link"],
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
            baseLink: 4,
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
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey(
        "runner_utility_longtail_trace_link_end_run_after_encounter",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trace_link_end_run_after_encounter",
      visibility: "public",
    },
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
      printingId: "onr_v1_182_submarine-uplink",
      setId: "originalset-v1",
      collectorNumber: "182",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
