import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1029),
    title: "Leech",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you rez this ice, put 2 Leech counters on it.\nEach Leech counter gives −1 strength to the ice or icebreaker it is on.\nIf the Runner successfully passes this ice, remove 1 Leech counter from it. Then put 1 Leech counter on an icebreaker used during this encounter, if any, unless the Runner forgoes their next action or pays 3 credits.\nIf this ice has no Leech counters, trash it. This trashing cannot be prevented.\n-> End the run.",
    localizations: {
      de: {
        title: "Leech",
        rulesText:
          "Lege bei jedem Rez dieses ICE 2 Leech-Marker darauf.\nJeder Leech-Marker gibt dem ICE oder Icebreaker, auf dem er liegt, −1 Stärke.\nPassiert der Runner dieses ICE erfolgreich, entferne 1 Leech-Marker davon. Lege danach 1 Leech-Marker auf einen in dieser Begegnung verwendeten Icebreaker, falls vorhanden, sofern der Runner nicht auf seine nächste Aktion verzichtet oder 3 Credits zahlt.\nHat dieses ICE keine Leech-Marker, trashe es. Dieses Trashen kann nicht verhindert werden.\n-> Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=4",
        note: "CM-C029; Chrysalid Matrix v1.1e2, Seite 4, Zeile 1, Spalte 2. Originalbindung 8952d1dea26e01a6a0990dfdce8fa2d760fc12fa8d31a68700b1e582b13612d4.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c029:cc3d206c073c223ea2994aaebb113a35be05f8b136fb1a39783ddd40608114b5",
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
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_counters_to_source",
          counterType: "leech",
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
        counterType: "leech",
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
        kind: "end_the_run",
        capabilityKey: capabilityKey("end_the_run"),
        addressability: ["action", "quote", "debug"],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c029",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C029",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
