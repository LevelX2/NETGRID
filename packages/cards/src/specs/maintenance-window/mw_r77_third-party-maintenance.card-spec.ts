import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1257),
    title: "Third-Party Maintenance",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Immediately after you pass a rezzed piece of ice with at least 1 subroutine during your turn, you may put 1 wear counter on it if you broke all its subroutines during this encounter and have already completed a normal maintenance action this turn. Use this ability at most once per turn across all copies of Third-Party Maintenance.",
    localizations: {
      de: {
        title: "Fremdwartung",
        rulesText:
          "Unmittelbar nachdem du in deinem Zug ein gerezztes ICE mit mindestens 1 Subroutine passiert hast, darfst du 1 Verschleißmarker darauf legen, falls du in dieser Begegnung alle seine Subroutinen gebrochen und in diesem Zug bereits eine normale Wartungsaktion abgeschlossen hast. Nutze diese Fähigkeit höchstens einmal pro Zug über alle Exemplare von Fremdwartung hinweg.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_r77_third_party_maintenance" },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("strain_fully_broken_passed_ice"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "add_counters_to_fully_broken_passed_ice",
      cost: { kind: "credit", amount: 0 },
      timing: "after_passing_fully_broken_ice",
      target: "that_ice",
      limit: "once_per_turn_per_definition_after_normal_maintenance",
      counterType: "strain",
      amount: 1,
      counterEffect: {
        kind: "ice_strength",
        amountPerCounter: -1,
        minimumStrength: 0,
      },
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "ice_sabotage" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r77",
      setId: "maintenance-window",
      collectorNumber: "MW-R77",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
