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
      "Only the top program here is in play.\nAt the start of your turn, pay [1] or move it to the bottom.\nIf Jukebox leaves play, trash all programs on it.\nA: Install a non-icebreaker program on top here.\nA, [1]: Move the top program to the bottom.",
    localizations: {
      fr: {
        title: "TENEBRUM™ Jukebox",
        rulesText:
          "Seul le programme du dessus est en jeu.\nAu début de votre tour, payez [1]\nou placez-le sous la pile de cette carte.\nSi TENEBRUM™ Jukebox quitte le jeu, effacez tous les programmes qui s’y trouvent.\nA : Installez ici, sur le dessus, un programme qui n’est pas un brise-glace.\nA, [1] : Placez le programme du dessus sous cette pile.",
      },
      de: {
        title: "TENEBRUM™ Musikbox",
        rulesText:
          "Nur das oberste Programm hier ist im Spiel.\nZu Beginn deines Zuges zahle [1] oder lege es nach unten.\nVerlässt die Musikbox das Spiel, trashe alle Programme darauf.\nA: Installiere hier oben ein Programm außer einem Icebreaker.\nA, [1]: Lege das oberste Programm nach unten.",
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
