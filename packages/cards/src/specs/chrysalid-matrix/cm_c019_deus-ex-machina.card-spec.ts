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
      fr: {
        title: "Deus Ex Machina",
        rulesText:
          "Lorsque vous rezzez Deus Ex Machina, payez [X] pour y placer X pions Deus. X doit être supérieur à 1. Retirez un pion Deus après chaque rencontre avec Deus Ex Machina. Si vous ne le pouvez pas, effacez Deus Ex Machina ; cet effacement ne peut pas être prévenu. Au début de chaque rencontre avec Deus Ex Machina, lancez X dés. Si vous obtenez au moins un 1 ou un 2, mettez fin au piratage.\n→ Payez [1] pour mettre fin au piratage.",
      },
      de: {
        title: "Deus ex Machina",
        rulesText:
          "Zahle beim Rezzen [X] und lege X Deus-Marker auf dieses ICE. X muss größer als 1 sein. Entferne nach jeder Begegnung einen davon. Kannst du das nicht, trashe dieses ICE. Das lässt sich nicht verhindern.\nWirf zu Beginn jeder Begegnung X Würfel. Bei mindestens einer 1 oder 2 endet der Run.\n→ Zahle [1], um den Run zu beenden.",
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
