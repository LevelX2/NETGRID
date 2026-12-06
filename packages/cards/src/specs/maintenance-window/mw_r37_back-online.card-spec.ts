import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(694),
    title: "Back Online",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The first time you complete a normal maintenance action on an installed card you control during your turn, you may draw 2 cards.",
    flavorText: "“Hear that? She’s running again.”",
    localizations: {
      de: {
        title: "Wieder am Netz",
        rulesText:
          "Wenn du in deinem Zug zum ersten Mal eine normale Wartungsaktion einer eigenen installierten Karte abschließt, darfst du 2 Karten ziehen.",
        flavorText: "„Hört ihr das? Sie läuft wieder.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-3d7edd54-6034-4e26-875d-cb7bbb6d6767:baccca42371ea6e8498e8d73714fc7aba42ddb9aed6145ae161555cd38b38139",
      },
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
    normalMaintenanceReward: {
      capabilityKey: capabilityKey("normal_maintenance_optional_draw"),
      addressability: ["plan", "action", "quote", "debug"],
      availability: "runner_installed",
      trigger: "first_own_normal_maintenance_completed",
      optional: true,
      effect: { kind: "draw_cards", amount: 2 },
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r37",
      setId: "maintenance-window",
      collectorNumber: "MW-R37",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
