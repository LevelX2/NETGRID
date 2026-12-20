import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(336),
    title: "Corolla Speed Chip",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [1] from the bank on Corolla Speed Chip when it is installed. Use this bit only to pay for using killers during runs. If you use the bit, replace it from the bank at the start of your next turn.",
    localizations: {
      fr: {
        title: "Puce accélératrice Corolla",
        rulesText:
          "À l’installation de Puce accélératrice Corolla, placez-y [1] de la banque. N’utilisez ce crédit que pour payer l’utilisation de Tueurs pendant les piratages. Si vous l’utilisez, remplacez-le à partir de la banque au début de votre prochain tour.",
      },
      de: {
        title: "Corolla-Beschleunigerchip",
        rulesText:
          "Lege beim Installieren [1] aus der Bank auf Corolla-Beschleunigerchip. Nutze ihn nur für Killer während Runs. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges aus der Bank auf.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_124_corolla-speed-chip",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Corolla Speed Chip",
        note: "Official errata adds ‘from the bank’ to the refill instruction.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["chip"],
      numeric: {
        installCost: 1,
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
      usableFor: ["using_killer_during_run"],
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
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_124_corolla-speed-chip",
      setId: "originalset-v1",
      collectorNumber: "124",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
