import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(80),
    title: "Food Fight",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      'Food Fight has one "*End the run" subroutine for every [2] you pay, above the rez cost, when you rez it.',
    localizations: {
      fr: {
        title: "Bataille de nourriture",
        rulesText:
          "Lorsque vous rezzez « Bataille de nourriture », cette glace a une routine « *Mettez fin au piratage » pour chaque tranche de [2] que vous payez en plus de son coût de rez.",
      },
      de: {
        title: "Essensschlacht",
        rulesText:
          "Food Fight erhält beim Rezzen für je zusätzlich bezahlte [2] eine „*Beende den Run“-Subroutine.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_022_food-fight",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["deckrash", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    variableRez: {
      capabilityKey: capabilityKey("rez_with_paid_end_run_subroutines"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "paid_end_the_run_subroutines",
      additionalCostPerSubroutine: 2,
      minSubroutines: 0,
      visibility: "public",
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
        roleDetail: "rez_paid_scaling_ice",
        evidenceProfile: "rez_paid_scaling_ice",
        confidence: "medium",
        rationale:
          "ICE Semantic Review v1: Food Fight bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_022_food-fight",
      setId: "proteus",
      collectorNumber: "P022",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
