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
      "While Load Regulator is active and rezzed, during an encounter you may give a piece of your ice on this data fort that the Runner is currently encountering +4 strength until the end of this encounter. This costs nothing and can be used once per run with each copy of Load Regulator. Bonuses from multiple copies are cumulative. After this run ends, for each use place 1 strain counter on the exact piece of ice strengthened by that use. The strength bonus and its delayed effect persist if Load Regulator is removed or deactivated; they do not transfer to replacement ice.\n\nEach strain counter on installed ice reduces its strength by 1 for as long as that counter remains on it, regardless of whether Load Regulator is still installed or active. Apply all strength modifications first, then limit the resulting strength to a minimum of 0. This neither removes strain counters nor limits their number. Strain does not put ice into maintenance or affect its other functions. The counters persist beyond the end of encounters and runs and are not automatically removed at the start of a turn. A subsequent strength boost neither ignores nor removes existing strain counters.\n\n1 action, 1 credit: Remove all strain counters from exactly one piece of your installed ice with at least 1 strain counter on this data fort. Use this ability only while Load Regulator is active and rezzed, during your Corp main phase outside a run. It does not matter which copy caused the strain. Other counters and maintenance states remain unchanged.",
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
          "Solange Lastregler aktiv und gerezzt ist, darfst du während einer Begegnung einem eigenen ICE auf diesem Datenfort, dem der Runner gerade begegnet, bis zum Ende dieser Begegnung +4 Stärke geben. Dies kostet nichts und kann einmal pro Run mit jedem Exemplar von Lastregler genutzt werden. Die Boni mehrerer Exemplare sind kumulativ. Nach dem Ende dieses Runs lege für jede Nutzung 1 Belastungsmarker auf genau das dadurch verstärkte ICE. Die Verstärkung und ihre Nachwirkung bleiben bestehen, wenn Lastregler entfernt oder deaktiviert wird; sie gehen nicht auf ein Ersatz-ICE über.\n\nJeder Belastungsmarker auf installiertem ICE senkt dessen Stärke um 1, solange der Marker darauf liegt, unabhängig davon, ob Lastregler noch installiert oder aktiv ist. Verrechne zuerst sämtliche Stärkeänderungen und begrenze erst dann die tatsächliche Stärke auf mindestens 0. Dadurch werden keine Belastungsmarker entfernt oder in ihrer Anzahl begrenzt. Belastung versetzt ICE nicht in Wartung und beeinträchtigt seine übrigen Funktionen nicht. Die Marker bleiben über Begegnungs- und Runende hinaus bestehen und werden zu Zugbeginn nicht automatisch entfernt. Eine erneute Verstärkung ignoriert oder entfernt vorhandene Belastungsmarker nicht.\n\n1 Aktion, 1 Credit: Entferne alle Belastungsmarker von genau einem eigenen installierten ICE mit mindestens 1 Belastungsmarker auf diesem Datenfort. Nutze diese Fähigkeit nur, solange Lastregler aktiv und gerezzt ist, während deines Korp-Hauptzugs außerhalb eines Runs. Es spielt keine Rolle, welches Exemplar die Belastung verursacht hat. Andere Marker und Wartungszustände bleiben unverändert.",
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
          "studio:card:mw-c21:ae65a6bab022c109db7bea809f2388e18f20b7af0bbb5ca41f90d7a30111e6d8",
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
