import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1209),
    title: "Soft Reset",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Don’t wake her. She’s at 98 percent.”",
    rulesText:
      "Replenish all credits on stealth cards as if it were the start of your turn.",
    localizations: {
      de: {
        title: "Sanfter Neustart",
        flavorText: "„Nicht wecken. Sie ist bei 98 Prozent.“",
        rulesText:
          "Fülle alle Credits auf Karten mit Tarnung wieder auf, als wäre es der Beginn deines Zuges.",
      },
      fr: {
        title: "Redémarrage à chaud",
        flavorText: "« Ne la réveille pas. Elle en est à 98 %. »",
        rulesText:
          "Remplacez tous les crédits Furtivité comme si c’était le début de votre tour.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r032--sanfter-neustart--soft-reset",
        note: "RIP-R032; Original-PDF Runner S. 4, Zeile 2, Spalte 4. Füllt nur Tarnungsquellen nach deren gewöhnlichen Zugbeginnregeln auf.",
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
      playCost: { kind: "fixed", credits: 2 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        kind: "on_play",
        costs: "printed",
        capabilityKey: capabilityKey("refresh_stealth_credits_as_turn_start"),
        addressability: ["plan", "action", "quote", "debug"],
        effects: [
          {
            kind: "refresh_runner_stealth_credits_as_turn_start",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r032",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R032",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
