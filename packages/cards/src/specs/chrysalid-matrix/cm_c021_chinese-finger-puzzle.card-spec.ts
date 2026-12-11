import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1021),
    title: "Chinese Finger Puzzle",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you rez this ice, put 2 Puzzle counters on it.\nEach Puzzle counter gives −1 strength to the ice or icebreaker it is on.\nIf the Runner successfully passes this ice, remove 1 Puzzle counter from it. Then put 1 Puzzle counter on an icebreaker used during this encounter, if any, unless the Runner forgoes their next action or pays 3 credits.\nIf this ice has no Puzzle counters, trash it. This trashing cannot be prevented.\n-> End the run.",
    localizations: {
      de: {
        title: "Chinese Finger Puzzle",
        rulesText:
          "Lege bei jedem Rez dieses ICE 2 Puzzle-Marker darauf.\nJeder Puzzle-Marker gibt dem ICE oder Icebreaker, auf dem er liegt, −1 Stärke.\nPassiert der Runner dieses ICE erfolgreich, entferne 1 Puzzle-Marker davon. Lege danach 1 Puzzle-Marker auf einen in dieser Begegnung verwendeten Icebreaker, falls vorhanden, sofern der Runner nicht auf seine nächste Aktion verzichtet oder 3 Credits zahlt.\nHat dieses ICE keine Puzzle-Marker, trashe es. Dieses Trashen kann nicht verhindert werden.\n-> Beende den Run.",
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
        note: "CM-C021; Chrysalid Matrix v1.1e2; Seite 3, Zeile 1, Spalte 3; bindingHash 4ca8ce8b8c9f3285cfd571d9eaeac7719531d90a8c59b8c0655fe5b1163a90a6.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c021:bdc37c9262cc787f44169d2eb966db286bfa010a232103582fa3a4b391984c79",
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
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_counters_to_source",
          counterType: "puzzle",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("pass_strength_counter_transfer"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "transfer_strength_counter_after_pass",
        timing: "after_runner_passes_this_ice",
        counterType: "puzzle",
        removeAmount: 1,
        transferAmount: 1,
        counterEffect: {
          kind: "ice_and_icebreaker_strength",
          amountPerCounter: -1,
        },
        alternatives: { credits: 3, forgoNextAction: true },
        onEmpty: "trash_unpreventably",
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c021",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C021",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
