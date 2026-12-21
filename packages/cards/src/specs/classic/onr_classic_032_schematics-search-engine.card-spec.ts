import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(36),
    title: "Schematics Search Engine",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you access cards from HQ, expose all of the Corp's installed cards.",
    localizations: {
      fr: {
        title: "Moteur de recherche de plans",
        rulesText:
          "Chaque fois que vous accédez à des cartes du HQ, exposez toutes les cartes installées de la Corpo.",
      },
      de: {
        title: "Bauplan-Suchmaschine",
        rulesText:
          "Immer wenn du auf Karten in HQ zugreifst, exponiere alle installierten Karten der Korp.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_032_schematics-search-engine",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: [],
      numeric: {
        installCost: 2,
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
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("hq_access_expose_installed_corp_cards"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "hq_access_expose_all_installed_corp_cards",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "information_gain",
      },
      { kind: "plan_role", role: "global_expose_followup_support" },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_032_schematics-search-engine",
      setId: "classic",
      collectorNumber: "C032",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
