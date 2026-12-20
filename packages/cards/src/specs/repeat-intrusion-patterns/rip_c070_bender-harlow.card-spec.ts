import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1170),
    title: "Bender Harlow",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "During runs on this fort, each trace subroutine costs [2] extra to break.",
    localizations: {
      de: {
        title: "Bender Harlow",
        rulesText:
          "Bei Runs auf dieses Fort kostet jede Trace-Subroutine zusätzlich [2] zum Brechen.",
      },
      fr: {
        title: "Bender Harlow",
        rulesText:
          "Pendant les piratages de ce fort, il coûte [2] de plus pour neutraliser chaque routine de Trace.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c070--bender-harlow",
        note: "RIP-C070; Original-PDF S. 9, Zeile 2, Spalte 2.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 5,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "break_subroutine_cost",
        operation: "increase",
        amount: 2,
        activeWhile: "rezzed",
        side: "corp",
        visibility: "public",
        sourceZone: "corp_root",
        appliesTo: { cardType: "ice" },
        sameServerAsSource: true,
        onlySubroutineType: "initiate_trace",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c070",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C070",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
