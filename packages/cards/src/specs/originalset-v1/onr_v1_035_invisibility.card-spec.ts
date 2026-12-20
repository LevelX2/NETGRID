import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(247),
    title: "Invisibility",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [1] from the bank on Invisibility when it is installed. Use this bit only to pay for using icebreakers during runs, but not for using noisy icebreakers. If you use the bit, replace it at the start of your next turn.",
    localizations: {
      fr: {
        title: "Invisibilité",
        rulesText:
          "Lorsque vous installez « Invisibilité », placez-y [1] de la banque. N’utilisez ce crédit que pour payer l’utilisation de brise-glaces pendant des piratages, et jamais de brise-glaces bruyants. Si vous l’utilisez, remettez-le au début de votre prochain tour.",
      },
      de: {
        title: "Unsichtbarkeit",
        rulesText:
          "Lege beim Installieren [1] aus der Bank auf Unsichtbarkeit. Nutze ihn nur für Icebreaker während Runs, außer für auffällige Icebreaker. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges auf.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_035_invisibility",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["stealth"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      recurringCredits: 1,
    },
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
        role: "run_support",
      },
      {
        kind: "plan_role",
        role: "recurring_non_noisy_breaker_credits",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_035_invisibility",
      setId: "originalset-v1",
      collectorNumber: "035",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
