import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1226),
    title: "Not My Address",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install this resource face down.\nWhen you would receive at least 1 tag, you may trash this resource as a cost: Avoid 1 of those tags and draw 1 card.",
    localizations: {
      de: {
        title: "Nicht meine Adresse",
        rulesText:
          "Installiere diese Ressource verdeckt.\nWenn du mindestens 1 Tag erhalten würdest, darfst du diese Ressource als Kosten trashen: Vermeide 1 dieser Tags und ziehe 1 Karte.",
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
        installCost: 1,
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
        onAvoid: {
          kind: "draw_cards",
          recipient: "runner",
          amount: 1,
        },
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
