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
      "When you score this agenda, for each excess advancement counter you may search Archives for an operation or choose one from HQ. Show it to the Runner and place it face down here.\nYou may play operations on this agenda as if they were in HQ.",
    localizations: {
      de: {
        title: "Tresor für Notfallpläne",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du für jeden überschüssigen Entwicklungsmarker eine Operation im Archiv suchen oder aus dem HQ wählen. Zeige sie dem Runner und lege sie verdeckt auf diese Agenda.\nDu darfst diese Operationen wie aus dem HQ spielen.",
      },
      fr: {
        title: "Coffre des plans d’urgence",
        rulesText:
          "Lorsque vous marquez cet Agenda, pour chaque pion Avancement excédentaire, vous pouvez chercher une opération dans les Archives\nou en choisir une dans le HQ.\nMontrez-la au Runner, puis placez-la face cachée sur cet Agenda.\nVous pouvez jouer toute opération ainsi hébergée comme si elle était stockée dans le HQ.",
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
