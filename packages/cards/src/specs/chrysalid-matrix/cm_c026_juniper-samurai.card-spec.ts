import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1026),
    title: "Juniper Samurai",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of each encounter with Juniper Samurai, count the total number of installed programs and hardware cards. X is half that number, rounded down. For that encounter, Juniper Samurai gets +X strength and has X “-> End the run.” subroutines.",
    localizations: {
      fr: {
        title: "Samouraï Juniper",
        rulesText:
          "Au début de chaque rencontre avec Samouraï Juniper, comptez tous les programmes et matériels installés. X est la moitié de ce nombre, arrondie à l’inférieur. Pour cette rencontre, Samouraï Juniper gagne +X en force et possède X routines dont le texte est « Mettez fin au piratage. »",
      },
      de: {
        title: "Juniper Samurai",
        rulesText:
          "Zähle zu Beginn jeder Begegnung mit Juniper Samurai alle installierten Programme und Hardwarekarten. X ist die Hälfte dieser Zahl, abgerundet. Für diese Begegnung erhält Juniper Samurai +X Stärke und X Subroutinen mit dem Text „→ Beende den Run.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=3",
        note: "CM-C026; Chrysalid Matrix v1.1e2, Seite 3, Zeile 3, Spalte 2. Originalbindung 165daa6aea49a1ff6918ba0fb2ec98939481212107a2df338ea06d17123382bc.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c026:5ea7ddd1383a578a0a4f2d677312d627939b21a229935c5ae62117e5175b6978",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    iceEncounter: {
      capabilityKey: capabilityKey("encounter_installed_card_scaling"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "installed_card_count_strength_and_subroutines",
      cardTypes: ["program", "hardware"],
      divisor: 2,
      rounding: "down",
      subroutine: { kind: "end_the_run", visibility: "public" },
      visibility: "public",
    },
    printedSubroutines: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c026",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C026",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
