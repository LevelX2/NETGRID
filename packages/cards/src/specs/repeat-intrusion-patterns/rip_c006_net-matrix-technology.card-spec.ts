import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1106),
    title: "Net Matrix Technology",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of each run, Runner must pay [1] per tag in addition to any other costs, or end the run.",
    localizations: {
      de: {
        title: "Netzmatrix-Technologie",
        rulesText:
          "Zu Beginn jedes Runs zahlt der Runner zusätzlich [1] pro Tag oder beendet den Run.",
      },
      fr: {
        title: "Technologie de la matrice du réseau",
        rulesText:
          "Au début de chaque piratage, le Runner doit payer [1] par tag en plus de tous les autres coûts,\nou mettre fin au piratage.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c006--netzmatrix-technologie--net-matrix-technology",
        note: "RIP-C006, Original-PDF S. 1. Der Run beginnt nach seinen gewöhnlichen Startkosten. Jede gewertete Kopie verlangt ihre eigene Zahlung; der Runner darf stattdessen den begonnenen Run beenden.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 5,
        agendaPoints: 3,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "scored_run_start_tag_toll",
        operation: "pay_or_end_run",
        activeWhile: "scored",
        sourceZone: "corp_scored_agenda",
        creditsPerTag: 1,
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c006",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C006",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
