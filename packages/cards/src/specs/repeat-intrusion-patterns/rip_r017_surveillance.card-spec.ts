import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1194),
    title: "Surveillance",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "At the end of your turn, gain [1] for each run you made.",
    localizations: {
      de: {
        title: "Überwachung",
        rulesText:
          "Erhalte am Ende deines Zuges [1] für jeden Run, den du durchgeführt hast.",
      },
      fr: {
        title: "Surveillance",
        rulesText: "À la fin de votre tour, gagnez [1] par piratage effectué.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r017--überwachung--surveillance",
        note: "RIP-R017; Original-PDF Runner S. 3, Zeile 1, Spalte 1. Jeder tatsächlich gestartete Run zählt einmal, unabhängig vom Ausgang.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      end_of_runner_turn: [
        {
          capabilityKey: capabilityKey("end_turn_credits_per_run"),
          addressability: ["plan", "action", "quote", "debug"],
          mandatory: true,
          effects: [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: 1,
              per: { of: "runner_runs_this_turn" },
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r017",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R017",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
