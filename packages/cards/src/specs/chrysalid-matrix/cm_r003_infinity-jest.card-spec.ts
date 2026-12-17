import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1040),
    title: "Infinity Jest",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "All ice is encountered with its strength reduced by 2. You may not trash any of the Corp’s cards, even if an effect would allow you to trash cards that may not normally be trashed. On all icebreakers, the cost to use any subroutine that breaks one or more subroutines on a single piece of ice is increased by [X]. If the number of your installed icebreakers with different names is 1, then X=2; if it is 2, then X=1; otherwise, X=0.",
    localizations: {
      de: {
        title: "Unendlicher Spaß",
        rulesText:
          "Bei jeder Begegnung ist die Stärke des ICE um 2 verringert. Du darfst keine Karten der Korp trashen, selbst wenn ein Effekt dir erlaubt, Karten zu trashen, die normalerweise nicht getrasht werden können. Bei allen Icebreakern steigen die Kosten für den Einsatz jeder Subroutine, die mindestens eine Subroutine eines einzelnen ICE bricht, um [X]. Zähle die verschiedenen Namen deiner installierten Icebreaker. Bei 1 Namen gilt X = 2, bei 2 Namen gilt X = 1, sonst X = 0.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r003--unendlicher-spaß--infinity-jest",
        note: "CM-R003; Decktranskription Chrysalid Matrix v1.1e2, Runner, Seite 1, Zeile 1, Spalte 3.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 6,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "reduce",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        visibility: "public",
        duringBoundTemporaryEncounter: true,
        appliesTo: { side: "corp", cardType: "ice", encounteredOnly: true },
      },
      {
        kind: "break_ability_use_cost",
        operation: "increase",
        side: "runner",
        activeWhile: "installed",
        sourceZone: "runner_installed",
        visibility: "public",
        appliesTo: { cardType: "ice" },
        amountsByDistinctInstalledBreakerTitleCount: [0, 2, 1],
      },
      {
        kind: "runner_corp_trash_prohibition",
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "run_pressure" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r003",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R003",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
