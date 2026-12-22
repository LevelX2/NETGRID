import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(296),
    title: "Edited Shipping Manifests",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on HQ.\nIf the run is successful and the Corp has any credits when you would access HQ, do not access cards from HQ. Instead, the Corp loses [1] and gives you a tag, and you gain [10].",
    localizations: {
      fr: {
        title: "Manifestes d’expédition falsifiés",
        rulesText:
          "Effectuez un piratage sur le HQ.\nS’il réussit et que la Corpo a des crédits au moment où vous devriez accéder au HQ, n’accédez à aucune carte de cette zone. À la place, la Corpo perd [1] et vous donne un tag, et vous gagnez [10].",
      },
      de: {
        title: "Gefälschte Frachtlisten",
        rulesText:
          "Führe einen Run auf HQ durch.\nFalls der Run erfolgreich ist und die Korp Credits hat, wenn du auf HQ zugreifen würdest, greife nicht auf Karten von HQ zu; stattdessen verliert die Korp 1 Credit und gibt dir einen Tag, und du erhältst 10 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_084_edited-shipping-manifests",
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
        credits: 1,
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
            successfulRunAccessReplacement: "corp_lose_credits",
            successfulRunCreditLoss: 1,
            successfulRunRunnerTagGain: 1,
            successfulRunRunnerCreditGain: 10,
            successfulRunRequiresCorpCredits: true,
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
        kind: "strategic_role",
        role: "payoff_anchor",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.hq_pressure",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
      {
        kind: "strategic_exchange",
        exchange: "self_tag",
      },
      { kind: "plan_role", role: "conditional_hq_access_replacement" },
      {
        kind: "risk_interpretation",
        risk: "normal_hq_access_replaced",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "corp_empty_credit_pool_whiff",
        severity: "medium",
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
      printingId: "onr_v1_084_edited-shipping-manifests",
      setId: "originalset-v1",
      collectorNumber: "084",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
