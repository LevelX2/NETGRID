import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1055),
    title: "Private Kelp Tank",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of each of your turns, if Private Kelp Tank has a credit on it, move that credit to your credit pool. Otherwise, put a credit from the bank on Private Kelp Tank.\nIf any of your other installed resources leave play, trash Private Kelp Tank.",
    localizations: {
      fr: {
        title: "Cuve privée de varech",
        rulesText:
          "Au début de chacun de vos tours, si Cuve privée de varech porte un crédit, ajoutez-le à votre réserve. Sinon, placez-y un crédit de la banque.\nSi l’une de vos autres ressources installées quitte le jeu, effacez Cuve privée de varech.",
      },
      de: {
        title: "Privater Algentank",
        rulesText:
          "Liegt zu Beginn deines Zuges ein Credit auf dem privaten Algentank, nimm ihn in deinen Vorrat. Andernfalls lege einen Credit aus der Bank darauf.\nVerlässt eine deiner anderen installierten Ressourcen das Spiel, trashe den privaten Algentank.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r018--privater-algentank--private-kelp-tank (Chrysalid Matrix 1.1e2, Runner S. 2, Zeile 3, Spalte 3)",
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
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_other_runner_installation_leaves: {
        watchedTypes: ["resource"],
        effect: "trash_source",
        visibility: "public",
      },
      start_of_runner_turn: [
        {
          simultaneousResolution: { kind: "order_independent_between_copies" },
          effects: [
            {
              kind: "alternate_hosted_credit_at_turn_start",
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "recover_economy" },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      { kind: "risk_interpretation", risk: "slow_payback", severity: "high" },
      {
        kind: "risk_interpretation",
        risk: "resource_trash_before_break_even",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r018",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R018",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
