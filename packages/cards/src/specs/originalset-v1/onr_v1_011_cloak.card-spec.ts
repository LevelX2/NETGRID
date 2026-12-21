import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(223),
    title: "Cloak",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [3] from the bank on Cloak when it is installed. Use these bits only to pay for using icebreakers during runs, but not for noisy icebreakers. If you use any of these bits, replace them at the start of your next turn.",
    localizations: {
      fr: {
        title: "Cape",
        rulesText:
          "Lorsque vous installez « Cape », placez-y [3] de la banque. N’utilisez ces crédits que pour payer l’utilisation de brise-glaces pendant des piratages, et jamais de brise-glaces bruyants. Si vous utilisez de ces crédits, reconstituez-les au début de votre prochain tour.",
      },
      de: {
        title: "Tarnmantel",
        rulesText:
          "Lege beim Installieren [3] aus der Bank auf Tarnmantel. Nutze sie nur für Icebreaker während Runs, außer für auffällige Icebreaker. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_011_cloak",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["stealth"],
      numeric: {
        installCost: 7,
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
      recurringCredits: 3,
    },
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
      {
        kind: "plan_role",
        role: "recurring_non_noisy_breaker_credits",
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
      printingId: "onr_v1_011_cloak",
      setId: "originalset-v1",
      collectorNumber: "011",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
