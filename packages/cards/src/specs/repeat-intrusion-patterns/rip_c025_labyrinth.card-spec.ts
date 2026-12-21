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
      "→ End the run if an icebreaker has a RIP counter.\n→ End the run if an icebreaker has a RIP counter.\nBreaking each subroutine on this ice costs [1] extra per RIP counter on the Runner’s icebreakers.\nAfter the encounter, put 1 RIP counter on each icebreaker used here.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Labyrinth",
        rulesText:
          "→ Beende den Run, falls ein Icebreaker einen RIP-Marker hat.\n→ Beende den Run, falls ein Icebreaker einen RIP-Marker hat.\nDas Brechen jeder Subroutine dieses ICE kostet pro RIP-Marker auf den Icebreakern des Runners [1] mehr.\nNach der Begegnung erhält jeder hier genutzte Icebreaker 1 RIP-Marker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Labyrinthe",
        rulesText:
          "→ Mettez fin au piratage si un brise-glace porte un pion RIP.\n→ Mettez fin au piratage si un brise-glace porte un pion RIP.\nPour chaque routine de cette glace qu’il neutralise, le Runner paie [1] de plus par pion RIP sur ses brise-glaces.\nAprès la rencontre, placez 1 pion RIP sur chaque brise-glace utilisé ici.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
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
