import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(627),
    title: "Head Office Steps In",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play this operation only if you have no more than 1 credit. Gain 4 credits.",
    flavorText:
      "Head office still had its lights on. Tonight, that was good news.",
    localizations: {
      fr: {
        title: "Le siège intervient",
        rulesText:
          "Ne jouez cette opération que si vous avez au plus 1 crédit. Gagnez 4 crédits.",
        flavorText: "Le siège avait encore ses lumières allumées. Ce soir-là, c’était une bonne nouvelle.",
      },
      de: {
        title: "Die Zentrale springt ein",
        rulesText:
          "Spiele diese Operation nur, wenn du höchstens 1 Credit hast. Erhalte 4 Credits.",
        flavorText:
          "Im Hauptbüro brannte noch Licht. Das war heute eine gute Nachricht.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c26",
        note: "Revision 60dc1bd8-141e-4ffe-8484-3ddefa5c5101; content SHA256 608078d12088258e82e9f64955db0a85f33d484765039d376072de005ddae4d6; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c26:608078d12088258e82e9f64955db0a85f33d484765039d376072de005ddae4d6",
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
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_gain_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "corp_general_credits_at_most",
          amount: 1,
        },
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 4,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_627",
      setId: "maintenance-window",
      collectorNumber: "MW-C26",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
