import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1015),
    title: "Mother Hen",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install Mother Hen only in R&D or HQ.\nAll nodes and upgrades stored in this fort get +2 trash cost, even during the run in which Mother Hen is trashed.",
    localizations: {
      fr: {
        title: "Mère poule",
        rulesText:
          "N’installez « Mère poule » que dans la R&D ou le HQ.\nTous les Nodes et toutes les mises à niveau stockés dans ce fort ont +2 à leur coût d’effacement, même pendant le piratage au cours duquel « Mère poule » est effacée.",
      },
      de: {
        title: "Mother Hen",
        rulesText:
          "Installiere Mother Hen nur in F&E oder HQ.\nAlle in diesem Fort gespeicherten Nodes und Upgrades haben +2 Trashkosten, auch während des Runs, in dem Mother Hen getrasht wird.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c015:46bf1b5c8493028df4342a8804e762de8101a5566ecfcfcc9e8f157bf7d43030",
      },
      {
        source: "card_text",
        reference: "Chrysalid Matrix 1.1e2: CM-C015, Corp PDF page 2",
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
        rezCost: 1,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [
      { kind: "install_only_in_hq_or_rd", visibility: "public" },
    ],
    modifiers: [
      {
        kind: "trash_cost",
        operation: "increase",
        amount: 2,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: { cardType: "asset" },
        sameServerAsSource: true,
        targetScope: "stored_and_installed",
        includeSource: true,
        persistsUntilRunEndIfSourceTrashed: true,
      },
      {
        kind: "trash_cost",
        operation: "increase",
        amount: 2,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: { cardType: "upgrade" },
        sameServerAsSource: true,
        targetScope: "stored_and_installed",
        includeSource: true,
        persistsUntilRunEndIfSourceTrashed: true,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "strategic_role", role: "defensive_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c015",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C015",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
