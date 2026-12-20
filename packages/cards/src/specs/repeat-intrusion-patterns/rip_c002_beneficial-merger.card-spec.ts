import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1102),
    title: "Beneficial Merger",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Score an additional 1 agenda point when you score Beneficial Merger.",
    localizations: {
      de: {
        title: "Vorteilhafte Fusion",
        rulesText:
          "Wenn du diese Agenda wertest, erhältst du 1 zusätzlichen Agendapunkt.",
      },
      fr: {
        title: "Fusion avantageuse",
        rulesText:
          "Marquez 1 point d’Agenda supplémentaire lorsque vous marquez Fusion avantageuse.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=1",
        note: "RIP-C002; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 5,
        agendaPoints: 2,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("score_bonus_agenda_point"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "fixed_bonus_agenda_points_on_score",
      amount: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c002",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C002",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
