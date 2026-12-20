import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1169),
    title: "RIP Database",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "All RIP ice has +1 strength.\nWhen accessed while rezzed, place 1 RIP counter on an installed icebreaker.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "RIP-Datenbank",
        rulesText:
          "Alle RIP-ICE erhalten +1 Stärke.\nGreift der Runner auf diese gerezzte Node zu, lege 1 RIP-Marker auf einen installierten Icebreaker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Base de données RIP",
        rulesText:
          "Toutes les glaces RIP gagnent +1 en force.\nLorsque le Runner accède à cette carte rezzée, placez 1 pion RIP sur un brise-glace installé.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c069--rip-datenbank--rip-database",
        note: "RIP-C069; Original-PDF S. 9; der Controller der Quelle wählt das Ziel.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: { side: "corp", cardType: "ice", subtype: "rip" },
      },
    ],
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_choose_icebreaker_to_mark"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "requires_rezzed",
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "choose_installed_icebreaker_counter",
            chooser: "corp",
            counterType: "rip",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c069",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C069",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
