import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1037),
    title: "Selective Power Spike",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Do not play Selective Power Spike as an action; instead, play it when Runner pays for using an icebreaker to break any number of subroutines on a piece of ice he or she is encountering, and only if no other Selective Power Spike has been played this run.\nTrace X – If trace is successful, prevent the first of these subroutines from being broken. Runner may attempt to break that subroutine again, but must pay [4], in addition to any other costs, to do so. X is twice the strength of the encountered ice. After the encounter, if trace has been successful, forgo your next action and trash that piece of ice. That trashing cannot be prevented.",
    localizations: {
      de: {
        title: "Gezielte Spannungsspitze",
        rulesText:
          "Spiele diese Karte nicht als Aktion. Spiele sie stattdessen, wenn der Runner für den Einsatz eines Icebreakers zahlt, um mindestens eine Subroutine des ICE zu brechen, dem er gerade begegnet. In diesem Run darf noch keine andere Gezielte Spannungsspitze gespielt worden sein.\nTrace X – Verhindere bei Erfolg, dass die erste dieser Subroutinen gebrochen wird. Der Runner darf erneut versuchen, sie zu brechen, muss dafür aber zusätzlich zu allen anderen Kosten [4] zahlen. X ist die doppelte Stärke des ICE, dem der Runner begegnet. War der Trace erfolgreich, verzichte nach der Begegnung auf deine nächste Aktion und trashe dieses ICE. Dieser Trash kann nicht verhindert werden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=5",
        note: "CM-C037; Chrysalid Matrix v1.1e2, Seite 5, Zeile 1, Spalte 1; EN/DE-Abgleich über den eingecheckten Spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    runEncounterInterventions: [
      {
        capabilityKey: capabilityKey("paid_break_prevention_trace"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "paid_break_prevention_trace",
        timing: "after_paid_icebreaker_break",
        traceStrengthMultiplier: 2,
        retryAdditionalCreditCost: 4,
        corpActionDebt: 1,
        limit: "once_per_run_per_title",
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c037",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C037",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
