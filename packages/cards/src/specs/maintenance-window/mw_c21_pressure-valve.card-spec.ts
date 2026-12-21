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
      "Once per run: The ICE being encountered on this fort gets +4 strength for this encounter and 1 wear counter at encounter end (−1 strength per counter; minimum total strength 0).\n\nRepair: 1 action + 1 credit: Remove all wear counters from one of your ICE with wear on this fort.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("boost_current_encounter_ice_strength"),
        actionLabel: "Load Regulator: +4 strength for this encounter",
      },
      {
        capabilityKey: capabilityKey("remove_local_ice_strain"),
        actionLabel: "Load Regulator: remove all wear from one local ice",
      },
    ],
    localizations: {
      fr: {
        title: "Régulateur de charge",
        rulesText:
          "Une fois par piratage : La glace rencontrée sur ce fort gagne +4 en force pour cette rencontre et reçoit 1 marqueur de tension à la fin de la rencontre (−1 en force par marqueur ; force totale minimale 0).\n\nRéparation : 1 action + 1 crédit : Retirez tous les marqueurs de tension d’une de vos glaces de ce fort qui en porte.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("boost_current_encounter_ice_strength"),
            actionLabel: "Régulateur de charge : +4 en force pour cette rencontre",
          },
          {
            capabilityKey: capabilityKey("remove_local_ice_strain"),
            actionLabel: "Régulateur de charge : retirer tous les marqueurs de tension d’une glace de ce fort",
          },
        ],
      },
      de: {
        title: "Lastregler",
        rulesText:
          "Einmal pro Run: Das ICE, dem der Runner auf diesem Fort gerade begegnet, erhält für diese Begegnung +4 Stärke und bei deren Ende 1 Verschleißmarker (je −1 Stärke; Gesamtstärke mindestens 0).\n\nReparatur: 1 Aktion + 1 Credit: Entferne alle Verschleißmarker eines eigenen verschlissenen ICE auf diesem Fort.",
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
              "Lastregler: allen Verschleiß eines örtlichen ICE entfernen",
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
      {
        source: "project_ruling",
        reference:
          "docs/architecture/card-rules/maintenance-window-pilot-contract.md#lastregler",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/ice-strain.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["control_system"],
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
            encounterEndCounter: {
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
