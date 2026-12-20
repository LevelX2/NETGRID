import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(331),
    title: "Arasaka Portable Prototype",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+3 MU.\n\nInstallation costs 1 agenda point in addition to the normal cost.\n\nInstall with [3] from the bank. Spend only on icebreakers during runs. Refill used credits from the bank at the start of your next turn.\n\n(Only one deck can be in play. Trash older decks.)",
    localizations: {
      fr: {
        title: "Prototype portable Arasaka",
        rulesText:
          "+3 MU.\n\nL’installation coûte 1 point d’Agenda en plus du coût normal.\n\nÀ l’installation, placez [3] de la banque sur cette carte. Ne dépensez ces crédits que pour des brise-glaces pendant les piratages. Au début de votre prochain tour, remplacez les crédits utilisés à partir de la banque.\n\n(Un seul Deck peut être en jeu. Effacez les Decks plus anciens.)",
      },
      de: {
        title: "Arasaka-Tragprototyp",
        rulesText:
          "+3 MU.\n\nDie Installation kostet zusätzlich 1 Agendapunkt.\n\nLege beim Installieren [3] aus der Bank auf Arasaka-Tragprototyp. Nutze sie nur für Icebreaker während Runs. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_119_arasaka-portable-prototype",
      },
      {
        source: "project_ruling",
        reference:
          "docs/source/Netrunner Errata 1.70.md#Arasaka Portable Prototype",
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
        installCost: 11,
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
      memoryLimitBonus: 3,
      recurringCredits: 3,
    },
    hardwareDeck: true,
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 3,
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
      usableFor: ["using_icebreaker_during_run"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
    installAdditionalCosts: [
      {
        kind: "agenda_point",
        amount: 1,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      { kind: "plan_role", role: "memory_support" },
      { kind: "plan_role", role: "icebreaker_credit_support" },
      {
        kind: "strategic_exchange",
        exchange: "score_progress",
      },
      {
        kind: "risk_interpretation",
        risk: "future_agenda_point_forfeit",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "deck_replacement_conflict",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_119_arasaka-portable-prototype",
      setId: "originalset-v1",
      collectorNumber: "119",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
