import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1115),
    title: "Beagle",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Trace 0: +1 limit per RIP counter on Runner icebreakers. If successful, give the Runner 1 tag.\nAfter the encounter, put 1 RIP counter on each icebreaker used on this ice.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Beagle",
        rulesText:
          "→ Trace 0: Erhöhe das Trace-Limit um 1 pro RIP-Marker auf Icebreakern. Bei Erfolg erhält der Runner 1 Tag.\nNach der Begegnung erhält jeder hier eingesetzte Icebreaker 1 RIP-Marker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Beagle",
        rulesText:
          "→ Trace 0 : Augmentez la limite de Trace de 1 par pion RIP sur les brise-glaces du Runner. En cas de réussite, donnez 1 tag au Runner.\nAprès la rencontre, placez 1 pion RIP sur chaque brise-glace utilisé ici.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=2",
        note: "RIP-C015; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules transcribed from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "bloodhound", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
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
        capabilityKey: capabilityKey("subroutine_trace_rip_total_tag"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace",
        traceLimit: 0,
        traceLimitPerRunnerIcebreakerCounter: "rip",
        onSuccess: [
          {
            kind: "add_tags",
            recipient: "runner",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c015",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C015",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
