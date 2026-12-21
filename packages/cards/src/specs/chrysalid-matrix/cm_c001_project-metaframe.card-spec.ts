import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1001),
    title: "Project Metaframe",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose a fort when you score Project Metaframe.\n[X]: During Runner’s next turn, all pieces of ice on that fort get +1 strength. X is the number of pieces of ice on that fort. Use this ability only at the end of your turn.",
    localizations: {
      fr: {
        title: "Projet Metaframe",
        rulesText:
          "Lorsque vous marquez « Projet Metaframe », choisissez un fort.\n[X] : Pendant le prochain tour du Runner, toutes les glaces de ce fort gagnent +1 en force. X est le nombre de glaces de ce fort. N’utilisez cette capacité qu’à la fin de votre tour.",
      },
      de: {
        title: "Projekt Metaframe",
        rulesText:
          "Wenn du diese Agenda wertest, wähle ein Fort.\n[X]: Im nächsten Zug des Runners erhalten alle ICE an diesem Fort +1 Stärke. X ist die Anzahl der ICE an diesem Fort. Nutze diese Fähigkeit nur am Ende deines Zuges.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c001--projekt-metaframe--project-metaframe (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 1, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray-ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey(
        "score_fort_paid_next_runner_turn_ice_strength",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "choose_fort_ice_strength_bonus",
      timing: "paid_corp_end_of_turn_next_runner_turn",
      amount: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_scoring_remote" },
      { kind: "strategic_role", role: "defensive_tool" },
      { kind: "strategy_anchor", strategyKey: "corp.ice_tax_glacier" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c001",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C001",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
