import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(335),
    title: "Bodyweight™ Data Crèche",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Provides +1 MU.\n\nOnce per turn, right after making a successful run, you can choose to make another run without taking an action to do so.\n\n(Only one deck can be in play at a time. Trash any older decks.)",
    localizations: {
      fr: {
        title: "Berceau de données Bodyweight™",
        rulesText:
          "Fournit +1 MU.\n\nUne fois par tour, juste après avoir effectué un piratage réussi, vous pouvez choisir d’en effectuer un autre sans dépenser d’action.\n\n(Un seul Deck peut être en jeu à la fois. Effacez les Decks plus anciens.)",
      },
      de: {
        title: "Bodyweight-Datenwiege",
        rulesText:
          "+1 MU.\n\nEinmal pro Zug darfst du unmittelbar nach einem erfolgreichen Run einen weiteren Run durchführen, ohne eine Aktion dafür auszugeben.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_123_bodyweight-data-creche",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["deck"],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      memoryLimitBonus: 1,
    },
    hardwareDeck: true,
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey(
          "successful_run_followups_optional_make_run_after_successful_run",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "optional_make_run_after_successful_run",
        limit: "once_per_turn_per_source",
        cost: "none",
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_123_bodyweight-data-creche",
      setId: "originalset-v1",
      collectorNumber: "123",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
