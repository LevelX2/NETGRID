import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1052),
    title: "TENEBRUM™ Jukebox",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Only the top program on Tenebrum Jukebox is considered to be in play. At the start of each of your turns, pay [1] or take the top program on Tenebrum Jukebox and make it the bottom program. If Tenebrum Jukebox leaves play, trash all programs on it.\nA: Install a non-icebreaker program on top of Tenebrum Jukebox.\nA, [1]: Take the top program on Tenebrum Jukebox and make it the bottom program.",
    localizations: {
      de: {
        title: "TENEBRUM™ Musikbox",
        rulesText:
          "Nur das oberste Programm auf der TENEBRUM Musikbox gilt als im Spiel. Zahle zu Beginn jedes deiner Züge [1] oder lege das oberste Programm auf der Musikbox unter alle anderen Programme darauf. Verlässt die Musikbox das Spiel, trashe alle Programme darauf.\nA: Installiere ein Programm, das kein Icebreaker ist, zuoberst auf der Musikbox.\nA, [1]: Lege das oberste Programm auf der Musikbox unter alle anderen Programme darauf.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=2",
        note: "CM-R015; Chrysalid Matrix v1.1e2, Seite 2, Zeile 2, Spalte 3. Abgleich: docs/spoiler/chrysalid-matrix.md (DE/EN).",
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
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    orderedRunnerProgramHost: {
      capabilityKey: capabilityKey("ordered_runner_program_host"),
      addressability: ["plan", "action", "quote", "debug"],
      installExcludesSubtype: "icebreaker",
      rotateActions: 1,
      rotateCredits: 1,
      upkeepCredits: 1,
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r015",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R015",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
