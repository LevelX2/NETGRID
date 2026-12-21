import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1110),
    title: "Synthetic Intelligence",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may not score Synthetic Intelligence the turn you install it.",
    localizations: {
      de: {
        title: "Synthetische Intelligenz",
        rulesText:
          "Du darfst diese Agenda nicht in dem Zug werten, in dem du sie installierst.",
      },
      fr: {
        title: "Intelligence synthétique",
        rulesText:
          "Vous ne pouvez pas marquer Intelligence synthétique pendant le tour où vous l’installez.",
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
        note: "RIP-C010; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Printed restriction applies to Corp scoring, not Runner theft.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ai", "research"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 2,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoreRestriction: { kind: "not_installed_this_turn" },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c010",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C010",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
