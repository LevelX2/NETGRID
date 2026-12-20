import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1108),
    title: "Research Technology",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score Research Technology, you may draw up to 5 cards.",
    localizations: {
      de: {
        title: "Forschungstechnologie",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du bis zu 5 Karten ziehen.",
      },
      fr: {
        title: "Technologie de recherche",
        rulesText:
          "Lorsque vous marquez Technologie de recherche, vous pouvez piocher jusqu’à 5 cartes.",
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
        note: "RIP-C008; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 3,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("score_optional_draw"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "optional_draw_on_score",
      maximum: 5,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c008",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C008",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
