import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

/** Canonical active Maintenance Window card. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(633),
    title: "Under the Counter",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Draw 2 cards. You may then reveal 1 hardware card from your hand. If you do, gain 1 credit and draw 1 more card.",
    flavorText: "The courier wanted no signature. Just someone to be home.",
    localizations: {
      fr: {
        title: "Sous le comptoir",
        rulesText:
          "Piochez 2 cartes. Vous pouvez ensuite révéler 1 carte Matériel de votre main. Si vous le faites, gagnez 1 crédit et piochez 1 carte de plus.",
        flavorText: "Le coursier ne voulait pas de signature. Seulement que quelqu’un soit là.",
      },
      de: {
        title: "Unter der Ladentheke",
        rulesText: "Ziehe 2 Karten. Du darfst danach 1 Hardwarekarte aus deiner Hand vorzeigen. Tust du das, erhalte 1 Credit und ziehe 1 weitere Karte.",
        flavorText: "Der Kurier wollte keine Unterschrift. Nur, dass jemand zu Hause war.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r26",
        note: "Original revision 2bebc6dd-19b6-4c75-9a51-a61aa776b81c; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r26:98377f3ca706e502653a6700b8c10db5cc7548b9c3ac411d09b4a3b19f1b763d",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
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
        capabilityKey: capabilityKey("abilities_on_play_draw_cards"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
          {
            kind: "optional_reveal_grip_hardware_for_reward",
            credits: 1,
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
      printingId: "maintenance_window_mw-r26",
      setId: "maintenance-window",
      collectorNumber: "MW-R26",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
