import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1104),
    title: "Employee-Owned Franchise",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Place 6 franchise counters on Employee-Owned Franchise when you score it.\nFranchise counter: Do not take your mandatory draw this turn. You may only use this ability at the start of your turn.",
    localizations: {
      de: {
        title: "Franchise in Mitarbeiterhand",
        rulesText:
          "Wenn du diese Agenda wertest, lege 6 Franchisemarker darauf.\nGib 1 Franchisemarker aus: Überspringe in diesem Zug das Pflichtziehen. Nutze diese Fähigkeit nur zu Beginn deines Zuges.",
      },
      fr: {
        title: "Franchise détenue par les salariés",
        rulesText:
          "Lorsque vous marquez Franchise détenue par les salariés, placez-y 6 pions Franchise.\nDépensez 1 pion Franchise : Sautez la pioche obligatoire de ce tour. N’utilisez cette capacité qu’au début de votre tour.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c004--franchise-in-mitarbeiterhand--employee-owned-franchise",
        note: "RIP-C004; Original-PDF S. 1. Der einzelne Pflichtzug wird ausgelassen; unabhängige zusätzliche Startzug-Effekte laufen weiter.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey(
        "scored_agenda_skip_base_draw_for_franchise_counter",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_start_turn_spend_counter_to_skip_base_draw",
      counterType: "franchise",
      countersOnScore: 6,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c004",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C004",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
