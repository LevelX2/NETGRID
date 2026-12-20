import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(643),
    title: "Cover Your Tracks",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Remove up to 2 tags.",
    flavorText: "By morning, the camera remembered only rain.",
    localizations: {
      fr: {
        title: "Effacez vos traces",
        rulesText:
          "Retirez jusqu’à 2 tags.",
        flavorText: "Au matin, la caméra ne se souvenait que de la pluie.",
      },
      de: {
        title: "Spurenverwischung",
        rulesText: "Entferne bis zu 2 Tags.",
        flavorText: "Am Morgen kannte die Kamera nur noch den Regen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r27",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r27:5ef0e24cc01a26f4ac63340ff44f55958f56e0165a0db09c30aa5fc61f38efb1",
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
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_remove_tags"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "remove_tags",
            recipient: "runner",
            mode: "up_to_amount",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r27",
      setId: "maintenance-window",
      collectorNumber: "MW-R27",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
