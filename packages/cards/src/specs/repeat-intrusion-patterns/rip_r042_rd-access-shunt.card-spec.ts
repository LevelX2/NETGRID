import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1307),
    title: "R&D Access Shunt",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "After a successful run on HQ, access cards from R&D instead of HQ.\nInstall only after a successful run on R&D this turn.",
    localizations: {
      de: {
        title: "Zugriffsumleitung zu F&E",
        rulesText: "Greife nach einem erfolgreichen Run auf HQ statt auf Karten aus dem HQ auf Karten aus F&E zu.\nInstalliere diese Hardware erst nach einem erfolgreichen F&E-Run in diesem Zug.",
      },
      fr: {
        title: "Dérivation d’accès vers la R&D",
        rulesText:
          "Après un piratage réussi contre le HQ, accédez aux cartes de la R&D à la place de celles du HQ.\nN’installez cette carte qu’après un piratage réussi contre la R&D ce tour-ci.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{
      source: "card_text",
      reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-r042--zugriffsumleitung-zu-fe--rd-access-shunt",
      note: "Original-PDF Runner S. 6, Z. 1, Sp. 2. Nur der Kartenstapel wird ersetzt, nicht das Fort oder sein Root.",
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
    installCapabilities: [{ kind: "runner_made_successful_run_on_server_this_turn", server: "rd", visibility: "public" }],
    runnerCentralPileShunt: { from: "hq", to: "rd" },
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [{
    schemaVersion: "printing-spec-v1",
    printingId: "repeat_intrusion_patterns_rip-r042",
    setId: "repeat-intrusion-patterns",
    collectorNumber: "RIP-R042",
    rarity: "uncommon",
  }],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
