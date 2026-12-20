import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(209),
    title: "Sunburst Cranial Interface",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Provides +1 MU and +1 hand size.\n\nPut [1] from the bank on Cranial Interface when it is installed. Use this bit only to pay for using icebreakers during runs, but not for using noisy icebreakers. If you use the bit, replace it from the bank at the start of your next turn.\n\n(Only one deck can be in play at a time. Trash any older decks.)",
    localizations: {
      fr: {
        title: "Interface crânienne Sunburst",
        rulesText:
          "+1 MU et +1 à la taille maximale de votre main.\n\nÀ l’installation, placez [1] de la banque sur Interface crânienne Sunburst. N’utilisez ce crédit que pour payer l’utilisation de brise-glaces pendant les piratages, à l’exclusion des brise-glaces Bruyants. Si vous le dépensez, remettez-le depuis la banque au début de votre prochain tour.\n\n(Un seul deck peut être en jeu à la fois. Effacez les decks plus anciens.)",
      },
      de: {
        title: "Sunburst-Schädelschnittstelle",
        rulesText:
          "+1 MU und +1 Handgröße.\n\nLege beim Installieren [1] aus der Bank auf Sunburst-Schädelschnittstelle. Nutze ihn nur für Icebreaker während Runs, außer für auffällige Icebreaker. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges auf.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_151_sunburst-cranial-interface",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["cybernetics", "deck", "stealth"],
      numeric: {
        installCost: 5,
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
      maxHandSizeBonus: 1,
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
      {
        kind: "hand_size",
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
      usableFor: ["using_icebreaker_during_run_non_noisy"],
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
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_151_sunburst-cranial-interface",
      setId: "proteus",
      collectorNumber: "P151",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
