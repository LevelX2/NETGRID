import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(628),
    title: "Send Backup",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Draw 2 cards. If you have at least 1 installed overloaded card, draw 2 additional cards.",
    flavorText: "The delivery note said tools. The crates said: by morning.",
    localizations: {
      fr: {
        title: "Envoyez des renforts",
        rulesText:
          "Piochez 2 cartes. Si vous avez au moins 1 carte installée surchargée, piochez 2 cartes supplémentaires.",
        flavorText: "Le bon de livraison disait : outils. Les caisses disaient : pour demain matin.",
      },
      de: {
        title: "Wir brauchen Verstärkung",
        rulesText:
          "Ziehe 2 Karten. Falls du mindestens 1 eigene installierte überlastete Karte hast, ziehe 2 weitere Karten.",
        flavorText:
          "Auf dem Lieferschein stand Werkzeug. Auf den Kisten stand: bis morgen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c27",
        note: "Revision aebb67c0-ad0c-4c14-930d-2c594349caab; content SHA256 a9ef470b14aba06cedc8f21a562f25f77f090c528e4c596549c53dec29850a2b; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c27:a9ef470b14aba06cedc8f21a562f25f77f090c528e4c596549c53dec29850a2b",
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
            kind: "draw_cards",
            recipient: "controller",
            amount: 2,
            condition: { kind: "corp_has_installed_overloaded_card" },
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_628",
      setId: "maintenance-window",
      collectorNumber: "MW-C27",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
