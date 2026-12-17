import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1003),
    title: "Contingency Plans Storage Vault",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "For each advancement counter over Contingency Plans Storage Vault’s difficulty that is on Contingency Plans Storage Vault when you score it, you may search the Archives for an operation, or choose one from HQ. Show that operation to Runner and put it face down on Contingency Plans Storage Vault. You may play any operation card that is on Contingency Plans Storage Vault as though it were stored in HQ.",
    localizations: {
      de: {
        title: "Tresor für Notfallpläne",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du für jeden Entwicklungsmarker über ihrem Entwicklungsbedarf das Archiv nach einer Operation durchsuchen oder eine Operation aus dem HQ wählen. Zeige dem Runner die jeweilige Operation und lege sie verdeckt auf diese Agenda. Du darfst jede darauf liegende Operation spielen, als wäre sie im HQ gespeichert.",
      },
      fr: {
        title: "Coffre des plans d’urgence",
        rulesText:
          "Lorsque vous finalisez ce projet, pour chaque pion Avancement au-delà de sa difficulté, vous pouvez chercher une opération dans les Archives ou en choisir une dans le QG. Montrez-la au Runner, puis placez-la face cachée sur ce projet. Vous pouvez jouer toute opération ainsi hébergée comme si elle était stockée dans le QG.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{
      source: "card_text",
      reference: "docs/spoiler/chrysalid-matrix.md#cm-c003--tresor-für-notfallpläne--contingency-plans-storage-vault (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 1, Spalte 3)",
    }],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["asset"],
      numeric: {
        installCost: null, memoryCost: null, rezCost: null, trashCost: null,
        advancementRequirement: 4, agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("score_host_operations_per_excess_advancement"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      kind: "score_host_operations_per_excess_advancement",
      perExcessAdvancementCounters: 1,
      sourceZones: ["hq", "archives"],
      revealWhenHosted: true,
      playAsStoredInHq: true,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "enabler" }],
    capabilities: [],
  },
  printings: [{
    schemaVersion: "printing-spec-v1", printingId: "chrysalid_matrix_cm-c003",
    setId: "chrysalid-matrix", collectorNumber: "CM-C003", rarity: "uncommon",
  }],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
