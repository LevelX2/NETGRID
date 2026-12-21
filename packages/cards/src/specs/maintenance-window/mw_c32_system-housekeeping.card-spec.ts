import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(684),
    title: "A Clean Sweep",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose 1:\n\n• Remove all Virus counters from 1 location: yourself, 1 of your installed ice, or 1 of your data forts (even with no counters). Draw 1 card.\n\n• Draw 2 cards, then put 1 card from HQ facedown under R&D.",
    localizations: {
      fr: {
        title: "Grand nettoyage",
        rulesText:
          "Choisissez 1 option :\n\n• Retirez tous les pions Virus de 1 des emplacements suivants : vous-même, 1 de vos glaces installées ou 1 de vos forts de données, même s’il n’y a aucun pion. Piochez 1 carte.\n\n• Piochez 2 cartes, puis placez 1 carte du HQ face cachée sous la R&D.",
      },
      de: {
        title: "Einmal durchwischen",
        rulesText:
          "Wähle 1:\n\n• Entferne alle Virusmarker von dir, 1 eigenen installierten ICE oder 1 eigenen Datenfort, auch wenn dort keine liegen. Ziehe 1 Karte.\n\n• Ziehe 2 Karten. Lege danach 1 Karte aus HQ verdeckt unter F&E.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c32:c5d03da8b5c14f3afac97875a6d896bf319fed7ef171aa77e07146b80b9a5a7a",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("purge_location_or_draw_bottom"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "purge_virus_location_or_draw_then_bottom_hq",
      purgeDrawCount: 1,
      drawCount: 2,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c32",
      setId: "maintenance-window",
      collectorNumber: "MW-C32",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
