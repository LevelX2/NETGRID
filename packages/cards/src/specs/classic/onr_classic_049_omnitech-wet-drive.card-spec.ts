import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(53),
    title: "Omnitech Wet Drive",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText:
      "“He never forgets a thing.\nHe just meets me for the first time every day.”",
    rulesText:
      "Your base MU is equal to the number of cards in your hand instead of 4.",
    localizations: {
      fr: {
        title: "Mémoire humide Omnitech",
        flavorText:
          "« Il n’oublie rien.\nIl fait ma connaissance chaque matin. »",
        rulesText:
          "Vos MU de base correspondent au nombre de cartes dans votre main, au lieu de 4.",
      },
      de: {
        title: "Omnitech-Nassspeicher",
        flavorText:
          "„Er vergisst nichts.\nEr erkennt mich bloß jeden Morgen neu.“",
        rulesText:
          "Deine Basis-MU entsprechen deiner Handkartenanzahl statt 4.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_049_omnitech-wet-drive",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["cybernetics"],
      numeric: {
        installCost: 0,
        memoryCost: null,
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
      capabilityKey: capabilityKey("base_memory_equals_grip_count"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "base_memory_equals_grip_count",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "rig_setup",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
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
      printingId: "onr_classic_049_omnitech-wet-drive",
      setId: "classic",
      collectorNumber: "C049",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
