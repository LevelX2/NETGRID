import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(192),
    title: "Cortical Cybermodem",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Provides +2 MU and +2 hand size.\n\nWhen you install Cortical Cybermodem, put [2] from the bank on it. Use these credits only to pay for using icebreakers during runs. Replace any credits you use with credits from the bank at the start of your next turn.\n\n(Only one deck can be in play at a time. Trash any older decks.)",
    localizations: {
      fr: {
        title: "Cybermodem cortical",
        rulesText:
          "+2 MU et +2 à la taille maximale de votre main.\n\nÀ l’installation, placez [2] de la banque sur Cybermodem cortical. N’utilisez ces crédits que pour payer l’utilisation de brise-glaces pendant les piratages. Si vous en utilisez, remettez les crédits dépensés depuis la banque au début de votre prochain tour.\n\n(Un seul deck peut être en jeu à la fois. Effacez les decks plus anciens.)",
      },
      de: {
        title: "Kortikales Cybermodem",
        rulesText:
          "+2 MU und +2 Handgröße.\n\nLege beim Installieren [2] aus der Bank auf Kortikales Cybermodem. Nutze sie nur für Icebreaker während Runs. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_134_cortical-cybermodem",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["cybernetics", "deck"],
      numeric: {
        installCost: 11,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      memoryLimitBonus: 2,
      maxHandSizeBonus: 2,
      recurringCredits: 2,
      strength: {
        kind: "not_applicable",
      },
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
      {
        kind: "hand_size",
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
          amount: 2,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 2,
      counterType: "bit",
      usableFor: ["using_icebreaker_during_run"],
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
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_134_cortical-cybermodem",
      setId: "proteus",
      collectorNumber: "P134",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
