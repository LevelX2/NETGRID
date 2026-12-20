import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(352),
    title: "Raven Microcyb Eagle",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Provides +1 MU.\n\nPrevents up to 1 Net damage each turn.\n\nPut [1] from the bank on Microcyb Eagle when it is installed. Use this bit only to pay for using icebreakers during runs. If you use the bit, replace it from the bank at the start of your next turn.\n\n(Only one deck can be in play at a time. Trash any older decks.)",
    localizations: {
      fr: {
        title: "Raven Microcyb Eagle",
        rulesText:
          "+1 MU.\n\nPrévient jusqu’à 1 point de dégâts réseau par tour.\n\nÀ l’installation, placez [1] de la banque sur Raven Microcyb Eagle. N’utilisez ce crédit que pour utiliser des brise-glaces pendant les piratages. Si vous l’utilisez, remettez-le depuis la banque au début de votre prochain tour.\n\n(Un seul deck peut être en jeu à la fois. Effacez les decks plus anciens.)",
      },
      de: {
        title: "Raven Microcyb „Adler“",
        rulesText:
          "+1 MU.\n\nVerhindert pro Zug bis zu 1 Netzwerkschaden.\n\nLege beim Installieren [1] aus der Bank auf Raven Microcyb „Adler“. Nutze ihn nur für Icebreaker während Runs. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges aus der Bank auf.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_140_raven-microcyb-eagle",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Raven Microcyb Eagle",
        note: "Official errata adds ‘up to’ and ‘from the bank’ to the printed text.",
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
      memoryLimitBonus: 1,
      recurringCredits: 1,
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
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 1,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 1,
      counterType: "bit",
      usableFor: ["using_icebreaker_during_run"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey(
          "damage_prevention_sources_damage_prevention",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net"],
        amount: 1,
        limit: {
          kind: "per_turn",
          amount: 1,
        },
        cost: {
          kind: "none",
        },
        priority: 124,
        visibility: "public",
      },
    ],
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
        role: "run_support",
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
      printingId: "onr_v1_140_raven-microcyb-eagle",
      setId: "originalset-v1",
      collectorNumber: "140",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
