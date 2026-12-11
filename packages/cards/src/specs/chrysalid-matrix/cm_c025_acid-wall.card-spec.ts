import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1025),
    title: "Acid Wall",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you rez this ice, put 2 Acid counters on it.\nEach Acid counter gives −1 strength to the ice or icebreaker it is on.\nIf the Runner successfully passes this ice, remove 1 Acid counter from it. Then put 1 Acid counter on an icebreaker used during this encounter, if any, unless the Runner forgoes their next action or pays 3 credits.\nIf this ice has no Acid counters, trash it. This trashing cannot be prevented.\n-> End the run.",
    localizations: {
      de: {
        title: "Acid Wall",
        rulesText:
          "Lege bei jedem Rez dieses ICE 2 Acid-Marker darauf.\nJeder Acid-Marker gibt dem ICE oder Icebreaker, auf dem er liegt, −1 Stärke.\nPassiert der Runner dieses ICE erfolgreich, entferne 1 Acid-Marker davon. Lege danach 1 Acid-Marker auf einen in dieser Begegnung verwendeten Icebreaker, falls vorhanden, sofern der Runner nicht auf seine nächste Aktion verzichtet oder 3 Credits zahlt.\nHat dieses ICE keine Acid-Marker, trashe es. Dieses Trashen kann nicht verhindert werden.\n-> Beende den Run.",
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
        note: "CM-C025, Seite 3, Zeile 3, Spalte 1; Chrysalid Matrix v1.1e2.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c025:a2bcba2ea2128e5d06cd993a8a7572f66c7d548b3d946b773c2e63ab8bcb6b75",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_counters_to_source",
          counterType: "acid",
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
        counterType: "acid",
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
        capabilityKey: capabilityKey("end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c025",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C025",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
