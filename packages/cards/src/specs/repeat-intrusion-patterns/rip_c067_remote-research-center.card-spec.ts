import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1167),
    title: "Remote Research Center",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "A: Draw a card from the bottom of R&D.",
    localizations: {
      de: {
        title: "Externes Forschungszentrum",
        rulesText: "1 Aktion: Ziehe die unterste Karte von F&E.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("activated_draw_from_rd_bottom"),
            actionLabel: "Ziehe die unterste Karte von F&E",
          },
        ],
      },
      fr: {
        title: "Centre de recherche à distance",
        rulesText: "A : Piochez une carte au bas de la R&D.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("activated_draw_from_rd_bottom"),
            actionLabel: "Piocher la carte du dessous de la R&D",
          },
        ],
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey("activated_draw_from_rd_bottom"),
        actionLabel: "Draw the bottom card of R&D",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=9",
        note: "RIP-C067; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Transcribed text from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("activated_draw_from_rd_bottom"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 1,
            deckEnd: "bottom",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c067",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C067",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
