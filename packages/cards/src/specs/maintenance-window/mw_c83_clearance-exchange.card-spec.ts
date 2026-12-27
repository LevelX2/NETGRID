import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1321),
    title: "Clearance Exchange",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once per turn, you may spend 1 action to discard 1 card from HQ, gain 2 credits, and draw 1 card.",
    flavorText:
      "“What’ll you give me for my customer data?”\n“We’ve already got it.”",
    capabilityText: [
      {
        capabilityKey: capabilityKey("discard_hq_gain_credits_then_draw"),
        actionLabel: "Discard 1 from HQ, gain 2 credits, then draw 1 card",
      },
    ],
    localizations: {
      fr: {
        title: "Bourse de liquidation",
        rulesText:
          "Une fois par tour, vous pouvez dépenser 1 action pour défausser 1 carte du HQ, gagner 2 crédits, puis piocher 1 carte.",
        flavorText: "« Combien pour mes données perso ? »\n« On les a déjà. »",
        capabilityText: [
          {
            capabilityKey: capabilityKey("discard_hq_gain_credits_then_draw"),
            actionLabel:
              "Défausser 1 carte du HQ, gagner 2 crédits, puis piocher 1 carte",
          },
        ],
      },
      de: {
        title: "Restpostenbörse",
        rulesText:
          "Einmal pro Zug darfst du für 1 Aktion 1 Karte aus HQ abwerfen, 2 Credits erhalten und 1 Karte ziehen.",
        flavorText:
          "„Was krieg ich für meine Kundendaten?“\n„Die haben wir schon.“",
        capabilityText: [
          {
            capabilityKey: capabilityKey("discard_hq_gain_credits_then_draw"),
            actionLabel:
              "1 HQ-Karte abwerfen, 2 Credits erhalten, dann 1 Karte ziehen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "maintenance-window-166:847233424b09f75f301362ba7086cfe38c5f5eaf:E6",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["transactions"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("discard_hq_gain_credits_then_draw"),
        addressability: ["plan", "action", "choice", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        limit: {
          kind: "once_per_turn_per_source",
          scope: "any_ability_on_source",
        },
        effects: [
          {
            kind: "corp_discard_then_gain_draw",
            target: "any_hq_card",
            gainCredits: 2,
            drawCount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c83",
      setId: "maintenance-window",
      collectorNumber: "MW-C83",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
