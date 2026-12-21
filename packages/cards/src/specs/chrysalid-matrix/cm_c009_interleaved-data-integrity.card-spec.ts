import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1009),
    title: "Interleaved Data Integrity",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Runner must pay [1], in addition to any other costs, to trash each node, including this one.",
    localizations: {
      fr: {
        title: "Intégrité des données entrelacées",
        rulesText:
          "Pour effacer chaque Node, y compris celui-ci, le Runner doit payer [1] en plus de tous les autres coûts.",
      },
      de: {
        title: "Verzahnte Datensicherung",
        rulesText:
          "Der Runner muss für jede Node, die er trasht, zusätzlich zu allen anderen Kosten [1] zahlen. Das gilt auch für diese Node.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c009--verzahnte-datensicherung--interleaved-data-integrity (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 3, Spalte 3)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "trash_cost",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: { cardType: "asset" },
        sameServerAsSource: false,
        targetScope: "stored_and_installed",
        includeSource: true,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "defensive_tool" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c009",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C009",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
