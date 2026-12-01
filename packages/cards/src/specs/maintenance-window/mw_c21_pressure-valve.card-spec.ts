import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(624),
    title: "Load Regulator",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once per run per copy, during an encounter: Give a piece of your ice that the Runner is encountering on this data fort +4 strength until the encounter ends. After the run ends, put 1 strain counter on that ice.\n\nEach strain counter on installed ice reduces its strength by 1. The bonus, delayed effect and strain persist without an active Load Regulator.\n\n1 action, 1 credit: Remove all strain counters from one of your installed ice with strain on this data fort. Use only during your main phase outside a run.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("boost_current_encounter_ice_strength"),
        actionLabel: "Load Regulator: +4 strength for this encounter",
      },
      {
        capabilityKey: capabilityKey("remove_local_ice_strain"),
        actionLabel: "Load Regulator: remove all strain from one local ice",
      },
    ],
    localizations: {
      de: {
        title: "Lastregler",
        rulesText:
          "Je Exemplar einmal pro Run, während einer Begegnung: Gib dem eigenen ICE, dem der Runner auf diesem Datenfort gerade begegnet, bis Begegnungsende +4 Stärke. Nach Runende erhält genau dieses ICE 1 Belastungsmarker.\n\nJeder Belastungsmarker auf installiertem ICE senkt dessen Stärke um 1. Bonus, Nachwirkung und Belastung bleiben auch ohne aktiven Lastregler bestehen.\n\n1 Aktion, 1 Credit: Entferne alle Belastungsmarker von einem eigenen installierten belasteten ICE auf diesem Datenfort. Nur im eigenen Hauptzug außerhalb eines Runs.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "boost_current_encounter_ice_strength",
            ),
            actionLabel: "Lastregler: +4 Stärke für diese Begegnung",
          },
          {
            capabilityKey: capabilityKey("remove_local_ice_strain"),
            actionLabel:
              "Lastregler: alle Belastung eines örtlichen ICE entfernen",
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
        reference: "maintenance_window_pilot_004_pressure-valve",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c21:1c68f3daea0564dfcbd4aedd0ec514a694fe1f5008a7277e45a69fd31e8a5796",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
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
        capabilityKey: capabilityKey("boost_current_encounter_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_encounter",
        costs: [],
        limit: {
          kind: "once_per_run_per_source",
          scope: "source",
        },
        effects: [
          {
            kind: "add_current_encounter_ice_strength",
            target: "encountered_ice_on_source_fort",
            amount: 4,
            expires: "encounter_end",
            runEndCounter: {
              counterType: "strain",
              amount: 1,
              counterEffect: {
                kind: "ice_strength",
                amountPerCounter: -1,
                minimumStrength: 0,
              },
            },
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("remove_local_ice_strain"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
          {
            kind: "credit",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "remove_all_counters_from_own_same_fort_ice",
            counterType: "strain",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_pilot_004_pressure-valve",
      setId: "maintenance-window",
      collectorNumber: "MW-C21",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
