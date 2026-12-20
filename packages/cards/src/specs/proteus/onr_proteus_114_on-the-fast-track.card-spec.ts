import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(172),
    title: "On the Fast Track",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [8] if you trashed an advertisement card this turn, or gain [6] if you trashed a transactions card this turn.",
    localizations: {
      fr: {
        title: "Sur la voie rapide",
        rulesText:
          "Gagnez [8] si vous avez effacé une carte Publicité ce tour-ci, ou gagnez [6] si vous avez effacé une carte Transactions ce tour-ci.",
      },
      de: {
        title: "Auf der Überholspur",
        rulesText:
          "Erhalte 8 Credits, falls du in diesem Zug eine Werbung getrasht hast, oder 6 Credits, falls du eine Transaktion getrasht hast.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_114_on-the-fast-track",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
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
        capabilityKey: capabilityKey(
          "on_play_gain_credits_from_runner_trash_history",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits_for_runner_trash_history",
            recipient: "controller",
            advertisementAmount: 8,
            transactionsAmount: 6,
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
        role: "recover_economy",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_114_on-the-fast-track",
      setId: "proteus",
      collectorNumber: "P114",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
