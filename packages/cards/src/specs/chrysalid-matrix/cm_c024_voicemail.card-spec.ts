import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1024),
    title: "Voicemail",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ If you pay [1], Runner must jack out, or approach the outermost piece of ice on another random data fort instead of passing Voicemail. The run is now considered to be a run on that data fort. If there is no ice on that fort, Runner is considered to have passed the last piece of ice on that fort.\n→ If you pay [1], end the run.\n→ End the run.\nWhen you rez Voicemail, gain 1 Bad Publicity point.",
    localizations: {
      de: {
        title: "Sprachbox",
        rulesText:
          "→ Wenn du [1] zahlst, muss der Runner ausstöpseln oder sich dem äußersten ICE eines zufällig bestimmten anderen Datenforts nähern, anstatt die Sprachbox zu passieren. Der Run gilt jetzt als Run auf dieses Datenfort. Ist dort kein ICE installiert, gilt das letzte ICE an diesem Fort als passiert.\n→ Wenn du [1] zahlst, beende den Run.\n→ Beende den Run.\nBeim Rezzen der Sprachbox erhältst du 1 Punkt schlechte Publicity.",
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
        note: "CM-C024, Seite 3, Zeile 2, Spalte 3; implementiert gemäß dem zweisprachigen Quelltext in docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["wall", "random", "bad_publicity"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 7,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "subroutine_corp_pay_to_redirect_or_jack_out",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_pay_to_redirect_or_jack_out",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_corp_pay_to_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_pay_to_end_run",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    lifecycle: {
      on_rez: [{ kind: "add_bad_publicity", amount: 1, visibility: "public" }],
    },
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
      printingId: "chrysalid_matrix_cm-c024",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C024",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
