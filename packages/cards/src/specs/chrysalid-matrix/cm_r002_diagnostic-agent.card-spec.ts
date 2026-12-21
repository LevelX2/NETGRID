import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1039),
    title: "Diagnostic Agent",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of each of your turns, you may roll a die. On a 1, 2, or 3, put [1] from the bank on Diagnostic Agent. On a 4 or 5, put [2] from the bank on the Agent. On a 6, put [3] from the bank on the Agent. Use these bits only to pay for installing hardware. At the end of your turn, return to the bank any of these bits you did not spend.",
    localizations: {
      fr: {
        title: "Agent de diagnostic",
        rulesText:
          "Au début de chacun de vos tours, vous pouvez lancer un dé. Sur 1, 2 ou 3, placez [1] de la banque sur Agent de diagnostic. Sur 4 ou 5, placez-y [2] de la banque. Sur 6, placez-y [3] de la banque. N’utilisez ces crédits que pour payer l’installation de cartes de matériel. À la fin de votre tour, rendez à la banque ceux que vous n’avez pas dépensés.",
      },
      de: {
        title: "Diagnoseagent",
        rulesText:
          "Zu Beginn jedes deiner Züge darfst du einen Würfel werfen. Lege bei 1, 2 oder 3 [1] aus der Bank auf den Diagnoseagenten, bei 4 oder 5 [2] und bei 6 [3]. Verwende diese Credits nur zur Installation von Hardware. Gib am Ende deines Zuges alle ungenutzten Credits davon an die Bank zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r002--diagnoseagent--diagnostic-agent (Chrysalid Matrix 1.1e2, Runner S. 1, Zeile 1, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ai", "random"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("runner_start_hardware_reserve_roll"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "optional_start_turn_hardware_credit_roll",
      dieFaces: 6,
      amountByRoll: [1, 1, 1, 2, 2, 3],
      expiry: "end_of_runner_turn",
      visibility: "public",
    },
    restrictedHostedCreditSource: {
      counterType: "bit",
      availability: "runner_installed",
      usableFor: ["install_hardware"],
      onEmpty: "retain",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "economy" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r002",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R002",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
