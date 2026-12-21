import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(693),
    title: "Wrong Address",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if the Corp has at least 2 credits and at least 1 unrezzed piece of installed ice.\nThe Corp loses 2 credits. You gain 2 credits.",
    flavorText: "The address was right. The recipient was someone else.",
    localizations: {
      fr: {
        title: "Erreur d’adresse",
        rulesText:
          "Ne jouez cette carte que si la Corpo a au moins 2 crédits et au moins 1 glace installée non rezzée.\nLa Corpo perd 2 crédits. Vous gagnez 2 crédits.",
        flavorText: "L’adresse était correcte. Le destinataire, non.",
      },
      de: {
        title: "Falsch zugestellt",
        rulesText:
          "Nur spielbar, wenn die Korp mindestens 2 Credits hat und mindestens 1 ihrer installierten ICE ungerezzt ist.\nDie Korp verliert 2 Credits. Du erhältst 2 Credits.",
        flavorText:
          "Die Lieferadresse stimmte. Nur der Empfänger war ein anderer.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-4d96f1b8-936a-402d-8545-b13e3f0e1ea8:9e033306d0c7e66d6605636457bb1f598f85df2bb784a01db50251edf9d1f0e0",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("transfer_while_unrezzed_ice_installed"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "all_of",
          conditions: [
            { kind: "corp_has_installed_unrezzed_ice" },
            { kind: "credit_pool_at_least", side: "corp", amount: 2 },
          ],
        },
        effects: [
          {
            kind: "lose_credits",
            recipient: "corp",
            amount: 2,
            visibility: "public",
          },
          {
            kind: "gain_credits",
            recipient: "runner",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r36",
      setId: "maintenance-window",
      collectorNumber: "MW-R36",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
