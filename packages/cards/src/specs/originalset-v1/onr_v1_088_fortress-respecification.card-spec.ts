import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(300),
    title: "Fortress Respecification",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you made a successful run this turn.\nRearrange the ice installed on the last fort on which you made a successful run.\nThis does not expose any concealed ice.",
    localizations: {
      fr: {
        title: "Reconfiguration du fort",
        rulesText:
          "Ne jouez cette carte que si vous avez effectué un piratage réussi ce tour-ci.\nRéorganisez les glaces installées sur le dernier fort que vous avez piraté avec succès.\nCela n’expose aucune glace dissimulée.",
      },
      de: {
        title: "Fort neu verdrahten",
        rulesText:
          "Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run durchgeführt hast.\nOrdne die auf dem letzten Datenfort deines erfolgreichen Runs installierten ICE neu an.\nDies exponiert kein verdecktes ICE.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_088_fortress-respecification",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sabotage"],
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
    hiddenReplacementLongtail: {
      capabilityKey: capabilityKey(
        "hidden_replacement_longtail_successful_run_fort_ice_reorder",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "successful_run_fort_ice_reorder",
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "ice_order_control",
      },
      {
        kind: "plan_role",
        role: "future_run_support",
      },
      {
        kind: "line_support",
        lineKey: "runner.run_event_tempo",
        support: "supports",
      },
      {
        kind: "target_preference",
        purpose: "reorder_bound_successful_run_fort_ice",
        preferences: [
          "known_or_rezzed_ice",
          "high_break_cost_without_bonus",
          "blocks_relevant_run_path",
        ],
        avoid: ["hidden_info_dependent_choice"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_088_fortress-respecification",
      setId: "originalset-v1",
      collectorNumber: "088",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
