import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1195),
    title: "Amateur Hack",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put 3 hack counters on an icebreaker without hack counters. Each gives +1 strength. After each run, remove 1 hack counter from a program of your choice.",
    localizations: {
      de: {
        title: "Amateurhack",
        rulesText:
          "Lege 3 Hackmarker auf einen Icebreaker ohne Hackmarker. Jeder Hackmarker erhöht seine Stärke um 1. Entferne nach jedem Run 1 Hackmarker von einem Programm deiner Wahl.",
      },
      fr: {
        title: "Piratage amateur",
        rulesText:
          "Placez 3 pions Piratage sur un brise-glace qui n’en a pas. Chacun lui donne +1 en force. Après chaque piratage, retirez 1 pion Piratage d’un programme de votre choix.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r018--amateurhack--amateur-hack",
        note: "RIP-R018; Original-PDF Runner S. 3, Zeile 1, Spalte 2. Nach jedem bereits gestarteten Run wird genau ein Hackmarker entfernt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 4 },
      strength: { kind: "not_applicable" },
    },
    runnerEventTargetedEffect: {
      capabilityKey: capabilityKey(
        "add_three_hack_counters_to_unmarked_breaker",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "add_strength_counter_to_installed_icebreaker",
      counterType: "hack",
      amount: 3,
      requireEmpty: true,
      decayAfterRun: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r018",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R018",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
