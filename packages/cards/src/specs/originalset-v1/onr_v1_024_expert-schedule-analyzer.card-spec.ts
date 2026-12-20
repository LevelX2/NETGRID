import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(236),
    title: "Expert Schedule Analyzer",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After you access cards from HQ, look at all cards stored in HQ.",
    localizations: {
      fr: {
        title: "Analyseur expert d’horaires",
        rulesText:
          "Après avoir accédé à des cartes du HQ, regardez toutes les cartes du HQ.",
      },
      de: {
        title: "Terminplan-Experte",
        rulesText:
          "Nachdem du auf Karten in HQ zugegriffen hast, sieh dir alle Karten in HQ an.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_024_expert-schedule-analyzer",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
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
    accessHooks: [
      {
        capabilityKey: capabilityKey("access_hooks_post_access_private_look"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "post_access_private_look",
        afterAccessServer: "hq",
        lookZone: "hq",
        count: "all",
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "strategic_role",
        role: "information_tool",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_024_expert-schedule-analyzer",
      setId: "originalset-v1",
      collectorNumber: "024",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
