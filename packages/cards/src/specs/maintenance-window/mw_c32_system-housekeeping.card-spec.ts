import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(684),
    title: "System Housekeeping",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you play this operation, choose exactly one of the following modes:\n\n• Choose exactly one location: yourself, one of your installed ice, or one of your data forts. Remove all Virus counters from that location. Then draw 1 card. You may choose a location with no Virus counters.\n\n• Draw 3 cards. Then choose exactly 1 card from your entire HQ and put it facedown on the bottom of R&D.",
    localizations: {
      de: {
        title: "Systempflege",
        rulesText:
          "Wähle beim Spielen genau einen der folgenden Modi:\n\n• Wähle genau eine Stelle: dich selbst, ein eigenes installiertes ICE oder einen eigenen Datenfort. Entferne dort alle Virusmarker. Ziehe anschließend 1 Karte. Du darfst eine Stelle ohne Virusmarker wählen.\n\n• Ziehe 3 Karten. Wähle danach genau 1 Karte aus deinem gesamten HQ und lege sie verdeckt ganz unter R&D.",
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
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("purge_location_or_draw_bottom"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "purge_virus_location_or_draw_then_bottom_hq",
      purgeDrawCount: 1,
      drawCount: 3,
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
