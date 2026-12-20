import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1226),
    title: "Ripcord",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install this resource face down.\nWhen you would receive a tag during a run, you may trash this resource. If you do, avoid 1 of those tags and end the run.",
    localizations: {
      fr: {
        title: "Cordon de largage",
        rulesText:
          "Installez cette ressource face cachée.\nLorsque vous êtes sur le point de recevoir un tag pendant un piratage, vous pouvez effacer cette ressource. Si vous le faites, évitez 1 de ces tags et mettez fin au piratage.",
      },
      de: {
        title: "Reißleine",
        rulesText:
          "Installiere diese Ressource verdeckt.\nWürdest du während eines Runs einen Tag erhalten, darfst du diese Ressource trashen. Vermeide dann 1 dieser Tags und beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d691d5fb-d2aa-4c9c-937d-8e87fd00408a:542b993c4de4e24d5ea11a00e177a40b805bfbd56d91f964f29195ea8928c189",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["hidden"],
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
    tagPreventionSources: [
      {
        capabilityKey: capabilityKey("tag_prevention_sources_avoid_tag"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "avoid_tag",
        amount: 1,
        cost: { kind: "trash_source" },
        activeOnlyDuring: "during_run",
        onAvoid: { kind: "end_run" },
        priority: 120,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r63",
      setId: "maintenance-window",
      collectorNumber: "MW-R63",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
