import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(732),
    title: "All-Night Pharmacy",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action + 1 credit: Draw 3 cards.\nAfter you suffer at least 1 damage for the first time each turn, you may draw 1 card.",
    flavorText:
      "“The green stuff is for the shakes. Pay me when you can get the card back in the slot.”",
    capabilityText: [
      {
        capabilityKey: capabilityKey("paid_draw_three"),
        actionLabel: "Draw 3 cards",
      },
    ],
    localizations: {
      fr: {
        title: "Pharmacie de nuit",
        rulesText:
          "1 action + 1 crédit : piochez 3 cartes.\nLa première fois que vous subissez au moins 1 dégât à chaque tour, vous pouvez piocher 1 carte.",
        flavorText: "« Le truc vert, c’est pour les tremblements. Payez-moi quand vous réussirez à remettre la carte dans la fente. »",
        capabilityText: [
          {
            capabilityKey: capabilityKey("paid_draw_three"),
            actionLabel: "Piocher 3 cartes",
          },
        ],
      },
      de: {
        title: "Nachtapotheke",
        capabilityText: [
          {
            capabilityKey: capabilityKey("paid_draw_three"),
            actionLabel: "Ziehe 3 Karten",
          },
        ],
        rulesText:
          "1 Aktion + 1 Credit: Ziehe 3 Karten.\nNachdem du zum ersten Mal in einem Zug mindestens 1 Schaden erlitten hast, darfst du 1 Karte ziehen.",
        flavorText:
          "„Das Grüne ist gegen das Zittern. Zahlen kannst du, wenn du die Karte wieder in den Schlitz kriegst.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-717fcd78-634a-413a-8025-c49489f49da7:5109886ffe3104a3efb7cfb89c6f462f1a0f769eb4b3763995183e9cab41fd77",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("paid_draw_three"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 1 },
        ],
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
    firstDamageReward: {
      capabilityKey: capabilityKey("first_damage_optional_draw"),
      addressability: ["plan", "action", "quote", "debug"],
      availability: "runner_installed",
      trigger: "first_runner_damage_suffered_each_turn",
      optional: true,
      effect: { kind: "draw_cards", amount: 1 },
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r52",
      setId: "maintenance-window",
      collectorNumber: "MW-R52",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
