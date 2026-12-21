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
          "À chaque rez, placez 2 pions Puzzle sur cette glace.\nChaque pion Puzzle donne −1 en force à son hôte.\nSi le Runner franchit cette glace, retirez-en 1 pion Puzzle. Placez-en 1 sur un brise-glace utilisé ici, si possible, sauf si le Runner paie 3 crédits ou renonce à sa prochaine action.\nSi cette glace n’a plus de pion Puzzle, effacez-la. Cet effacement ne peut pas être prévenu.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Chinesische Fingerfalle",
        rulesText:
          "Lege bei jedem Rez 2 Rätselmarker auf dieses ICE. Jeder senkt die Stärke seines Trägers um 1.\nPassiert der Runner dieses ICE, entferne hier 1 Rätselmarker. Lege 1 auf einen dabei genutzten Icebreaker, falls möglich, außer der Runner zahlt 3 Credits oder verzichtet auf seine nächste Aktion.\nOhne Rätselmarker wird dieses ICE getrasht. Das lässt sich nicht verhindern.\n→ Beende den Run.",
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
