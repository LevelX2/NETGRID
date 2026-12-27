import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(328),
    title: "Total Genetic Retrofit",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Remove all tags, at no cost, and automatically avoid receiving your next tag.",
    flavorText: "“Mom knew me right away.\nI’d kept my shoes on.”",
    localizations: {
      fr: {
        title: "Refonte génétique intégrale",
        rulesText:
          "Retirez gratuitement tous vos tags et évitez automatiquement de recevoir votre prochain tag.",
        flavorText:
          "« Maman a tout de suite su que c’était moi.\nJ’avais gardé mes chaussures. »",
      },
      de: {
        title: "Genetische Rundumerneuerung",
        rulesText:
          "Entferne kostenlos alle Tags und vermeide automatisch deinen nächsten Tag.",
        flavorText:
          "„Mama hat mich sofort erkannt.\nIch hatte die Schuhe angelassen.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_116_total-genetic-retrofit",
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
        credits: 3,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_remove_tags"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "remove_tags",
            recipient: "runner",
            mode: "all",
            visibility: "public",
          },
          {
            kind: "avoid_next_tag",
            recipient: "runner",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_116_total-genetic-retrofit",
      setId: "originalset-v1",
      collectorNumber: "116",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
