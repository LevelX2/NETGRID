import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(317),
    title: "Priority Wreck",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on HQ.\nIf successful, instead of accessing cards from HQ, pay any number of credits to force the Corp to lose that many credits.",
    localizations: {
      fr: {
        title: "Sabotage des priorités",
        rulesText:
          "Effectuez un piratage sur le HQ.\nS’il réussit, n’accédez à aucune carte du HQ.\nÀ la place, payez autant de crédits que vous le souhaitez\npour faire perdre autant de crédits à la Corpo.",
      },
      de: {
        title: "Priorität: Totalschaden",
        rulesText:
          "Führe einen Run auf HQ durch.\nGreife bei einem erfolgreichen Run nicht auf Karten von HQ zu; bezahle stattdessen beliebig viele Credits, damit die Korp ebenso viele Credits verliert.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_105_priority-wreck",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_make_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "central_server",
              server: "hq",
            },
            successfulRunAccessReplacement: "runner_spend_corp_lose_credits",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "pressure_hq",
      },
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "plan_role",
        role: "hq_credit_denial",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_105_priority-wreck",
      setId: "originalset-v1",
      collectorNumber: "105",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
