import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1022),
    title: "Turnstile",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Ignore all effects and counters that increase Turnstile’s strength. For all other effects and counters, treat Turnstile as if it also had the keywords wall and sentry.\nIf the Runner breaks all subroutines on Turnstile and successfully passes it, gain [1].\n→ End the run.",
    localizations: {
      fr: {
        title: "Tourniquet",
        rulesText:
          "Ignorez tout effet ou pion qui augmente la force de Tourniquet. Pour les autres effets ou pions, considérez que Tourniquet a aussi les mots-clés Mur et Sentinelle.\nSi le Runner neutralise toutes les routines de Tourniquet et franchit cette glace avec succès, gagnez [1].\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Drehkreuz",
        rulesText:
          "Ignoriere bei Drehkreuz alle Effekte und Marker, die seine Stärke erhöhen. Behandle Drehkreuz für alle anderen Effekte und Marker so, als hätte es zusätzlich die Schlüsselwörter Wall und Sentry.\nBricht der Runner alle Subroutinen von Drehkreuz und passiert es erfolgreich, erhalte [1].\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c022--drehkreuz--turnstile (Chrysalid Matrix 1.1e2, Korp S. 3, Zeile 2, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["code_gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    multiSubtypeIcePass: {
      capabilityKey: capabilityKey("multi_subtype_ice_fully_broken_pass"),
      addressability: ["plan", "quote", "debug"],
      kind: "multi_subtype_ice_fully_broken_pass",
      extraNonStrengthSubtypes: ["sentry", "wall"],
      ignoreStrengthIncreases: true,
      corpCreditsAfterFullyBrokenPass: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_remote" },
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
      printingId: "chrysalid_matrix_cm-c022",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C022",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
