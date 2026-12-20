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
      "On each rez, put 2 Puzzle counters here.\nEach Puzzle counter gives its host −1 strength.\nOn a successful pass, remove 1 Puzzle counter here. Put 1 on an icebreaker used in the encounter, if any, unless the Runner pays 3 credits or forgoes their next action.\nNo Puzzle counters: Trash this ice (cannot be prevented).\n→ End the run.",
    localizations: {
      fr: {
        title: "Piège à doigts chinois",
        rulesText:
          "À chaque rez, placez ici 2 marqueurs Puzzle.\nChaque marqueur Puzzle donne −1 en force à son hôte.\nAprès un franchissement réussi, retirez ici 1 marqueur Puzzle. Placez-en 1 sur un brise-glace utilisé lors de la rencontre, s’il y en a un, sauf si le Runner paie 3 crédits ou renonce à sa prochaine action.\nSans marqueur Puzzle, effacez cette glace sans prévention possible.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Chinesische Fingerfalle",
        rulesText:
          "Bei jedem Rez: 2 Rätselmarker darauf.\nJe Rätselmarker: −1 Stärke für den Träger.\nBei erfolgreichem Passieren: Entferne hier 1 Rätselmarker. Lege 1 auf einen dabei benutzten Icebreaker, falls vorhanden, außer der Runner zahlt 3 Credits oder lässt seine nächste Aktion aus.\nOhne Rätselmarker: Trashe dieses ICE (unverhinderbar).\n→ Beende den Run.",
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
