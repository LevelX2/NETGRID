import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1188),
    title: "Misdirection",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install Misdirection, put [2] from the bank on it. Use these credits only during runs to pay for using icebreakers that are not noisy.\nAt the start of each run, put [1] from the bank on Misdirection.",
    localizations: {
      de: {
        title: "Ablenkung",
        rulesText:
          "Lege bei der Installation von Ablenkung [2] aus der Bank darauf. Nutze diese Credits nur während eines Runs für den Einsatz von Icebreakern. Auffällige Icebreaker sind davon ausgenommen.\nLege zu Beginn jedes Runs [1] aus der Bank auf Ablenkung.",
      },
      fr: {
        title: "Diversion",
        rulesText:
          "À l’installation de Diversion, placez-y [2] de la banque. N’utilisez ces crédits que pour payer l’utilisation de brise-glaces pendant des piratages, et jamais pour les brise-glaces bruyants.\nAu début de chaque piratage, placez [1] de la banque sur Diversion.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=2",
        note: "RIP-R011; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["stealth"],
      numeric: {
        installCost: 4,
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
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 2,
          visibility: "public",
        },
      ],
      on_runner_run_start: [
        {
          effects: [
            {
              kind: "add_hosted_credits",
              target: "source",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
    },
    restrictedHostedCreditSource: {
      counterType: "bit",
      usableFor: ["using_icebreaker_during_run_non_noisy"],
      availability: "runner_installed",
      onEmpty: "retain",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r011",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R011",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
