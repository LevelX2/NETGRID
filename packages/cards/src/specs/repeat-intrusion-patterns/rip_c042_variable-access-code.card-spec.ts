import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1142),
    title: "Variable Access Code",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ End the run.\nBreak each subroutine: +[1] per RIP counter on Runner icebreakers.\nAfter the encounter, put 1 RIP counter on each icebreaker used here.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Variabler Zugangscode",
        rulesText:
          "→ Beende den Run.\nDas Brechen jeder Subroutine dieses ICE kostet [1] mehr pro RIP-Marker auf Icebreakern.\nNach der Begegnung erhält jeder hier eingesetzte Icebreaker 1 RIP-Marker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Code d’accès variable",
        rulesText:
          "→ Mettez fin au piratage.\nNeutraliser chaque routine de cette glace coûte [1] de plus par pion RIP sur les brise-glaces du Runner.\nAprès la rencontre, placez 1 pion RIP sur chaque brise-glace utilisé ici.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=6",
        note: "RIP-C042; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules transcribed from the curated project spoiler.",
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
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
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
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c042",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C042",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
