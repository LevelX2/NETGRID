import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1072),
    title: "Requisition Form Rebuild",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you made a successful run on the Archives this turn. Choose up to five different data forts and expose one card in or on each of those forts.",
    localizations: {
      fr: {
        title: "Reconstitution du bon de réquisition",
        rulesText:
          "Ne jouez cette carte que si vous avez réussi un piratage des Archives ce tour-ci. Choisissez jusqu’à cinq forts de données différents et exposez une carte dans ou sur chacun de ces forts.",
      },
      de: {
        title: "Rekonstruiertes Anforderungsformular",
        rulesText:
          "Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run auf das Archiv durchgeführt hast. Wähle bis zu fünf verschiedene Datenforts und exponiere an oder in jedem dieser Forts eine Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r035--rekonstruiertes-anforderungsformular--requisition-form-rebuild (Chrysalid Matrix 1.1e2, Runner S. 4, Zeile 3, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["detection"],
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
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_expose_one_per_distinct_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_made_successful_run_on_server_this_turn",
          server: "archives",
        },
        effects: [
          {
            kind: "expose_installed_cards",
            targets: "chosen_installed_corp_cards",
            scope: "one_card_each_of_distinct_forts",
            min: 0,
            max: 5,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "information" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r035",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R035",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
