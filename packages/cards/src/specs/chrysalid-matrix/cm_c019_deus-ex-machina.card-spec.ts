import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1019),
    title: "Deus Ex Machina",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you rez Deus Ex Machina, pay [X] to put X Deus counters on it. X must be greater than 1. Remove a Deus counter after each encounter with Deus Ex Machina. If you cannot, trash Deus Ex Machina; that trashing cannot be prevented. At the start of each encounter with Deus Ex Machina, roll X dice. If you rolled at least a 1 or a 2 in this way, end the run.\n→ Pay [1] to end the run.",
    localizations: {
      de: {
        title: "Deus ex Machina",
        rulesText:
          "Zahle beim Rezzen dieses ICE [X], um X Deus-Marker darauf zu legen. X muss größer als 1 sein. Entferne nach jeder Begegnung mit diesem ICE einen Deus-Marker. Kannst du das nicht, trashe dieses ICE. Dieser Trash kann nicht verhindert werden.\nWirf zu Beginn jeder Begegnung mit diesem ICE X Würfel. Zeigt mindestens einer davon eine 1 oder eine 2, beende den Run.\n→ Zahle [1], um den Run zu beenden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c019--deus-ex-machina--deus-ex-machina",
        note: "CM-C019; Chrysalid Matrix v1.1e2; Corp PDF page 3, row 1, col 1. Bilingual repository transcription.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["code_gate", "random"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    variableRez: {
      capabilityKey: capabilityKey("paid_rez_counter_reserve"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "x_counters",
      additionalCostPerValue: 1,
      minValue: 2,
      counterType: "deus",
      visibility: "public",
    },
    iceEncounter: {
      capabilityKey: capabilityKey("encounter_roll_paid_rez_reserve"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "roll_paid_rez_value_dice_to_end_run",
      dieFaces: 6,
      runEndingResults: [1, 2],
      afterEncounter: {
        counterType: "deus",
        amount: 1,
        ifInsufficient: "unpreventable_trash",
      },
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_corp_pay_to_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_pay_to_end_run",
        amount: 1,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "strategic_role", role: "defensive_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c019",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C019",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
