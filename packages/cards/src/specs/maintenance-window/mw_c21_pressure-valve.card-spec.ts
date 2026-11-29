import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(624),
    title: "Pressure Valve",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit, trash Pressure Valve: The ice on this data fort that the Runner is currently encountering gets +2 strength until the end of this encounter.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("boost_current_encounter_ice_strength"),
        actionLabel: "Pressure Valve: +2 strength for this encounter",
      },
    ],
    localizations: {
      de: {
        title: "Überdruckventil",
        rulesText:
          "1 Credit, trashe Überdruckventil: Das ICE auf diesem Datenfort, dem der Runner gerade begegnet, erhält bis zum Ende dieser Begegnung +2 Stärke.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "boost_current_encounter_ice_strength",
            ),
            actionLabel: "Überdruckventil: +2 Stärke für diese Begegnung",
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
          "studio:card:mw-c21:870187aabd19bdef1cdec9eb6856fd756c646982622a1e7a6f7d6fbbf541f851",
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
        rezCost: 1,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "corp" },
    abilities: [
      {
        capabilityKey: capabilityKey("boost_current_encounter_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_encounter",
        costs: [
          { kind: "credit", amount: 1 },
          { kind: "trash_source", amount: 1 },
        ],
        effects: [
          {
            kind: "add_current_encounter_ice_strength",
            target: "encountered_ice_on_source_fort",
            amount: 2,
            expires: "encounter_end",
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
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
