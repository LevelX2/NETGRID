import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1306),
    title: "HQ Access Shunt",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "After a successful run on R&D, access cards from HQ instead of R&D.\nInstall only after a successful run on HQ this turn.",
    localizations: {
      de: {
        title: "Zugriffsumleitung zum HQ",
        rulesText: "Greife nach einem erfolgreichen Run auf F&E statt auf Karten aus F&E auf Karten aus dem HQ zu.\nInstalliere diese Hardware erst nach einem erfolgreichen HQ-Run in diesem Zug.",
      },
      fr: {
        title: "Dérivation d’accès vers le HQ",
        rulesText:
          "Après un piratage réussi contre la R&D, accédez aux cartes du HQ à la place de celles de la R&D.\nN’installez cette carte qu’après un piratage réussi contre le HQ ce tour-ci.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{
      source: "card_text",
      reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-r040--zugriffsumleitung-zum-hq--hq-access-shunt",
      note: "Original-PDF Runner S. 5, Z. 2, Sp. 4. Nur der Kartenstapel wird ersetzt, nicht das Fort oder sein Root.",
    }],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 5, memoryCost: null, rezCost: null, trashCost: null,
        advancementRequirement: null, agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [{ kind: "runner_made_successful_run_on_server_this_turn", server: "hq", visibility: "public" }],
    runnerCentralPileShunt: { from: "rd", to: "hq" },
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [{
    schemaVersion: "printing-spec-v1",
    printingId: "repeat_intrusion_patterns_rip-r040",
    setId: "repeat-intrusion-patterns",
    collectorNumber: "RIP-R040",
    rarity: "uncommon",
  }],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
