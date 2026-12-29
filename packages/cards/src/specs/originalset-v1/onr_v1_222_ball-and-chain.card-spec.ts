import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(434),
    title: "Ball and Chain",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“It was cheap getting this far.”",
    rulesText:
      "[Subroutine] For the remainder of the run, Runner must pay [2] when encountering a piece of ice, in addition to any other costs, or end the run.",
    localizations: {
      fr: {
        title: "Boulet au pied",
        flavorText: "« Jusque-là, c’était donné. »",
        rulesText:
          "[Subroutine] Jusqu’à la fin de ce piratage, chaque fois que le Runner rencontre une glace, il doit payer [2] en plus de tous les autres coûts, ou mettre fin au piratage.",
      },
      de: {
        title: "Kugel und Kette",
        flavorText: "„Bis hierher war’s doch günstig.“",
        rulesText:
          "[Subroutine] Für den Rest des Runs muss der Runner bei jeder Begegnung mit einem ICE zusätzlich zu allen anderen Kosten [2] bezahlen oder den Run beenden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_222_ball-and-chain",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["code gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 5,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_run_duration_encounter_cost_or_end_run",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "run_duration_encounter_cost_or_end_run",
        amount: 2,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.ice_tax_glacier",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "encounter_pay_or_end_run_tax_ice",
        confidence: "high",
        rationale:
          "v2: Runner zahlt bei weiteren ICE-Encountern oder der Run endet; das ist kein Jackout-Tax.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_222_ball-and-chain",
      setId: "originalset-v1",
      collectorNumber: "222",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
