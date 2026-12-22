import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1012),
    title: "Bride of Krumz",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you rez Bride of Krumz, put [1] from the bank on it. Use this credit only for traces. If you spend it, replace it from the bank at the start of your next turn.\nEach piece of ice whose subroutines all initiate traces gets +1 strength.",
    localizations: {
      fr: {
        title: "La fiancée de Krumz",
        rulesText:
          "Lorsque vous rezzez « La fiancée de Krumz », placez-y [1] de la banque. N’utilisez ce crédit que pour payer des Traces. Si vous le dépensez, remplacez-le depuis la banque au début de votre prochain tour.\nToute glace dont toutes les routines lancent des Traces gagne +1 en force.",
      },
      de: {
        title: "Krumz’ Braut",
        rulesText:
          "Lege beim Rezzen dieser Karte [1] aus der Bank darauf. Verwende diesen Credit nur für Traces. Wenn du ihn ausgibst, ersetze ihn zu Beginn deines nächsten Zuges aus der Bank.\nAlle ICE, bei denen jede Subroutine einen Trace auslöst, erhalten +1 Stärke.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c012--krumz-braut--bride-of-krumz (Chrysalid Matrix 1.1e2, Corp S. 2, Zeile 1, Spalte 3)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "ai"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 1,
          visibility: "public",
        },
      ],
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: {
          side: "corp",
          cardType: "ice",
          subroutineComposition: "all_trace",
        },
      },
    ],
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_recurring_trace_credit_pool_bit",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "recurring_trace_credit_pool",
      amount: 1,
      counterType: "bit",
      spendWindow: "trace",
      refresh: "start_of_corp_turn_after_use",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_asset_modifier",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "line_support",
        lineKey: "corp.tag_trace_punish",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.tag_trace_punish",
        role: "enabler",
        roleDetail: "trace_credit_enabler",
        confidence: "low",
        rationale:
          "Small recurring trace-only credit support; not a tag source.",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c012",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C012",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
