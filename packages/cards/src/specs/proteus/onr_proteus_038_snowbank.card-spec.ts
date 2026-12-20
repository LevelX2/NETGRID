import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(96),
    title: "Snowbank",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*End the run unless Runner pays [1].\n\nGain [3] when you rez Snowbank.",
    localizations: {
      fr: {
        title: "Congère",
        rulesText:
          "*Mettez fin au piratage, sauf si le Runner paie [1].\n\nGagnez [3] lorsque vous rezzez Congère.",
      },
      de: {
        title: "Schneewall",
        rulesText:
          "*Beende den Run, außer der Runner zahlt [1].\n\nBeim Rezzen von Snowbank erhältst du [3].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_038_snowbank",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 0,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "subroutine_end_run_unless_runner_pays_one",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run_unless_runner_pays",
        amount: 1,
      },
    ],
    lifecycle: {
      on_rez: [
        {
          kind: "gain_credits",
          recipient: "corp",
          amount: 3,
          visibility: "public",
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "plan_role",
        role: "protect_remote",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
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
        roleDetail: "pay_or_end_run_ice",
        evidenceProfile: "pay_or_end_run_ice",
        confidence: "high",
        rationale:
          "ICE Semantic Review v1: Snowbank bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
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
      printingId: "onr_proteus_038_snowbank",
      setId: "proteus",
      collectorNumber: "P038",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
