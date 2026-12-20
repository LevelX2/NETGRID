import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1323),
    title: "Ghost Town",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After each successful run on Archives, put 1 virus counter on Ghost Town.\n\nAt the start of a run on another fort, spend any number of pairs of these counters. For each pair, you may bypass 1 piece of ice when approaching it during this run.",
    localizations: {
      fr: {
        title: "Ville fantôme",
        rulesText:
          "Après chaque piratage réussi contre les Archives, placez 1 pion Virus sur « Ville fantôme ».\n\nAu début d’un piratage contre un autre fort, dépensez un nombre quelconque de paires de ces pions. Pour chaque paire, vous pouvez contourner 1 glace à son approche pendant ce piratage.",
      },
      de: {
        title: "Geisterstadt",
        rulesText:
          "Nach jedem erfolgreichen Archivrun erhält Geisterstadt 1 Virusmarker.\n\nGib zu Beginn eines Runs auf ein anderes Fort beliebig viele Markerpaare aus. Pro Paar darfst du bei der Annäherung 1 ICE in diesem Run umgehen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-r79" },
      {
        source: "project_ruling",
        reference:
          "maintenance-window:847233424b09f75f301362ba7086cfe38c5f5eaf:cost-curve-draft:E8",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["virus"],
      numeric: {
        installCost: 9,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    virusCounter: {
      capabilityKey: capabilityKey(
        "successful_archives_run_source_virus_counter",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "virus",
      addOnSuccessfulRun: {
        timing: "run_success",
        server: "archives",
        counterScope: { kind: "source_card" },
        amount: 1,
        visibility: "public",
      },
    },
    runnerRunCounterBypass: {
      capabilityKey: capabilityKey("run_start_virus_counter_bypass"),
      addressability: ["plan", "action", "quote", "debug"],
      counterType: "virus",
      countersPerBypass: 2,
      excludedFort: "archives",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r79",
      setId: "maintenance-window",
      collectorNumber: "MW-R79",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
