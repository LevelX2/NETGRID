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
      "Encounter each piece of ice at −2 strength. You may never trash Corp cards, even if an effect lets you trash normally untrashable cards. Each use of a breaker routine to break one or more subroutines on a single piece of ice costs an extra [X]. Count distinct installed icebreaker names. For 1 name X = 2, for 2 names X = 1, otherwise X = 0.",
    localizations: {
      fr: {
        title: "Farce à l’infini",
        rulesText:
          "Chaque glace que vous rencontrez a −2 en force pendant la rencontre. Vous ne pouvez jamais effacer de cartes de la Corpo, même si un effet permet d’effacer des cartes normalement ineffaçables. Chaque utilisation d’une routine d’un brise-glace pour neutraliser une ou plusieurs routines d’une même glace coûte [X] de plus. Comptez les titres distincts de vos brise-glaces installés. Avec un seul titre, X vaut 2. Avec deux titres, X vaut 1. Sinon, X vaut 0.",
      },
      de: {
        title: "Unendlicher Spaß",
        rulesText:
          "Jedes ICE hat während der Begegnung −2 Stärke. Du darfst nie Korp-Karten trashen, selbst wenn ein Effekt es erlaubt. Jeder Einsatz eines Icebreakers zum Brechen einer oder mehrerer Subroutinen eines ICE kostet zusätzlich [X]. Zähle die verschiedenen Titel deiner installierten Icebreaker. Bei einem Titel ist X = 2, bei zwei Titeln X = 1, sonst X = 0.",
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
