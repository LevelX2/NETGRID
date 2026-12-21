import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1020),
    title: "Hecate",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If X is not defined, then X is the keyword code gate. At the start of each encounter with Hecate, roll a die. On a 1 or 2, X is the keyword sentry. On a 3 or 4, X is the keyword wall. On a 5 or 6, X is the keyword code gate.\n→ End the run.",
    localizations: {
      fr: {
        title: "Hécate",
        rulesText:
          "Si X n’est pas défini, X désigne le mot-clé Porte de code. Au début de chaque rencontre avec Hécate, lancez un dé. Sur 1 ou 2, X désigne Sentinelle. Sur 3 ou 4, X désigne Mur. Sur 5 ou 6, X désigne Porte de code.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Hekate",
        rulesText:
          "Solange X nicht festgelegt ist, steht X für das Schlüsselwort Code Gate. Wirf zu Beginn jeder Begegnung mit Hekate einen Würfel. Bei 1 oder 2 steht X für Sentry. Bei 3 oder 4 steht X für Wall. Bei 5 oder 6 steht X für Code Gate.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c020--hekate--hecate (Chrysalid Matrix 1.1e2, Korp S. 3, Zeile 1, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["x", "random"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    iceEncounter: {
      capabilityKey: capabilityKey("roll_six_to_set_encounter_ice_subtype"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "roll_die_set_ice_subtype",
      dieFaces: 6,
      defaultSubtype: "code_gate",
      subtypesByPair: ["sentry", "wall", "code_gate"],
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "tactic_interpretation", signal: "corp.remote_protection", use: "corp.remote_protection" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c020",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C020",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
