import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1033),
    title: "Isolated Partition Scheme",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Pay [X] to put X Partition counters on a rezzed node or upgrade. X cannot be greater than 2. Each Partition counter on a card gives +[1] trash cost to it.",
    localizations: {
      fr: {
        title: "Partitionnement isolé",
        rulesText:
          "Payez [X] pour placer X pions Partition sur un Node rezzé ou une mise à niveau rezzée. X ne peut pas dépasser 2. Chaque pion Partition sur une carte ajoute +[1] à son coût d’effacement.",
      },
      de: {
        title: "Isolierte Partitionen",
        rulesText:
          "Zahle [X], um X Partitionsmarker auf eine gerezzte Node oder ein gerezztes Upgrade zu legen. X darf höchstens 2 sein. Jeder Partitionsmarker auf einer Karte erhöht ihre Trashkosten um [1].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c033--isolierte-partitionen--isolated-partition-scheme (Chrysalid Matrix 1.1e2, Korp S. 4, Zeile 2, Spalte 3)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 2 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_pay_to_add_partition_counters",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "pay_to_add_partition_counters",
      maximum: 2,
      creditsPerCounter: 1,
      visibility: "public",
    },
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
      printingId: "chrysalid_matrix_cm-c033",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C033",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
