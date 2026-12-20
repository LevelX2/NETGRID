import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(287),
    title: "Zetatech Software Installer",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [2] bits on Software Installer when it is installed. Use these bits only to pay for installing programs. You may use these bits to install a program overwriting Software Installer itself. If you use any of these bits, replace them at the start of your next turn.",
    localizations: {
      fr: {
        title: "Installateur de logiciels Zetatech",
        rulesText:
          "À l’installation d’Installateur de logiciels Zetatech, placez [2] sur ce programme. N’utilisez ces crédits que pour l’installation de programmes. Vous pouvez les utiliser pour installer un programme qui écrase Installateur de logiciels Zetatech lui-même. Au début de votre prochain tour, remplacez les crédits ainsi utilisés.",
      },
      de: {
        title: "Zetatech-Installationshilfe",
        rulesText:
          "Lege beim Installieren [2] Credits auf Zetatech-Installationshilfe. Nutze sie nur für Programminstallationen, auch zum Überschreiben von Zetatech-Installationshilfe selbst. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_075_zetatech-software-installer",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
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
      recurringCredits: 2,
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
    },
    restrictedHostedCreditSource: {
      capacity: 2,
      counterType: "bit",
      usableFor: ["install_programs"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
      allowUseWhileOverwritingSource: true,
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
        kind: "target_preference",
        purpose: "install_best_program_with_recurring_credit",
        preferences: [
          "program_repairs_missing_coverage",
          "program_affordable_after_install",
          "high_install_cost_or_memory",
        ],
        avoid: ["target_would_break_host_limit"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_075_zetatech-software-installer",
      setId: "originalset-v1",
      collectorNumber: "075",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
