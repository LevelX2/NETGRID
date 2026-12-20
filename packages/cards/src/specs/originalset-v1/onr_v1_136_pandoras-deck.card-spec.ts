import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(348),
    title: "Pandora’s Deck",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Provides +2 MU.\n\nPut [3] from the bank on Pandora’s Deck when it is installed. Use these bits only to pay for increasing your link. If you use any of these bits, replace them from the bank at the start of your next turn.\n\n(Only one deck can be in play at a time. Trash any older decks.)",
    localizations: {
      fr: {
        title: "Deck de Pandore",
        rulesText:
          "+2 MU.\n\nÀ l’installation, placez [3] de la banque sur Deck de Pandore. N’utilisez ces crédits que pour augmenter votre Link. Au début de votre prochain tour, reconstituez depuis la banque les crédits utilisés.\n\n(Un seul deck peut être en jeu à la fois. Effacez les decks plus anciens.)",
      },
      de: {
        title: "Pandoras Deck",
        rulesText:
          "+2 MU.\n\nLege beim Installieren [3] aus der Bank auf Pandoras Deck. Nutze sie nur zur Erhöhung deines Links. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_136_pandoras-deck",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Pandora’s Deck",
        note: "Official errata adds ‘from the bank’ to the refill instruction.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["deck"],
      numeric: {
        installCost: 6,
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
      memoryLimitBonus: 2,
      recurringCredits: 3,
    },
    hardwareDeck: true,
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 3,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 3,
      counterType: "bit",
      usableFor: ["increase_link"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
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
      printingId: "onr_v1_136_pandoras-deck",
      setId: "originalset-v1",
      collectorNumber: "136",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
