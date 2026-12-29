import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(90),
    title: "Misleading Access Menus",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Choosing is free.”",
    rulesText:
      "*End the run unless Runner pays [1].\n\nGain [3] when you rez Misleading Access Menus.",
    localizations: {
      fr: {
        title: "Menus d’accès trompeurs",
        flavorText: "« Le choix est gratuit. »",
        rulesText:
          "*Mettez fin au piratage, sauf si le Runner paie [1].\n\nGagnez [3] lorsque vous rezzez Menus d’accès trompeurs.",
      },
      de: {
        title: "Trügerische Zugriffsmenüs",
        flavorText: "„Die Auswahl ist kostenlos.“",
        rulesText:
          "*Beende den Run, außer der Runner zahlt [1].\n\nBeim Rezzen von Misleading Access Menus erhältst du [3].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_032_misleading-access-menus",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["code_gate"],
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
        value: 1,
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
          "ICE Semantic Review v1: Misleading Access Menus bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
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
      printingId: "onr_proteus_032_misleading-access-menus",
      setId: "proteus",
      collectorNumber: "P032",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
