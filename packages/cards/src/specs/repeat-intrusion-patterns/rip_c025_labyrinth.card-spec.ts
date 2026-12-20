import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1125),
    title: "Labyrinth",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Run ends if a breaker has a RIP counter.\n→ Run ends if a breaker has a RIP counter.\nEach break: +[1] per RIP on all breakers.\nAfter encounter: 1 RIP to each breaker used.\nRunner, action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Labyrinth",
        rulesText:
          "→ Runende bei RIP-Marker auf einem Icebreaker.\n→ Runende bei RIP-Marker auf einem Icebreaker.\nJe Bruch: +[1] pro RIP-Marker auf Icebreakern.\nNach Begegnung: 1 RIP-Marker je benutztem Icebreaker.\nRunner, 1 Aktion + [1]: 1 RIP-Marker entfernen.",
      },
      fr: {
        title: "Labyrinthe",
        rulesText:
          "→ Le piratage prend fin si un brise-glace porte un pion RIP.\n→ Le piratage prend fin si un brise-glace porte un pion RIP.\nChaque neutralisation : +[1] par pion RIP sur l’ensemble des brise-glaces.\nAprès la rencontre : 1 pion RIP sur chaque brise-glace utilisé.\nRunner, une action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=4",
        note: "RIP-C025; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules transcribed from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["code_gate", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 8,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 4,
      },
    },
    modifiers: [
      {
        kind: "break_subroutine_cost",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_installed",
        side: "corp",
        visibility: "public",
        appliesTo: { cardType: "ice" },
        repeat: {
          kind: "for_each_runner_icebreaker_counter",
          counterType: "rip",
        },
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("mark_used_icebreakers_after_encounter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "mark_used_icebreakers_after_encounter",
        counterType: "rip",
        amount: 1,
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_run_first"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run_if_runner_icebreaker_counter",
        counterType: "rip",
        minimum: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run_second"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run_if_runner_icebreaker_counter",
        counterType: "rip",
        minimum: 1,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c025",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C025",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
