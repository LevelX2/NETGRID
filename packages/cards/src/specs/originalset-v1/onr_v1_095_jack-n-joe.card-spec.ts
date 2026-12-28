import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(307),
    title: "Jack ’n’ Joe",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText:
      "“The first coffee wakes me up.\nThe second wakes up the Net.\nNobody drinks the third one willingly.”",
    rulesText: "Draw three cards.",
    localizations: {
      fr: {
        title: "Jack ’n’ Joe",
        flavorText:
          "« Le premier café me réveille.\nLe deuxième réveille le Réseau.\nLe troisième, personne ne le boit de bon gré. »",
        rulesText: "Piochez trois cartes.",
      },
      de: {
        title: "Jack ’n’ Joe",
        flavorText:
          "„Der erste Kaffee weckt mich.\nDer zweite weckt das Netz.\nDen dritten trinkt niemand mehr freiwillig.“",
        rulesText: "Ziehe drei Karten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_095_jack-n-joe",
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
            amount: 3,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "draw_for_answers",
      },
      {
        kind: "tactic_interpretation",
        signal: "draw.card",
        use: "draw.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_095_jack-n-joe",
      setId: "originalset-v1",
      collectorNumber: "095",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
