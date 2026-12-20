import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const distributeAdvancementCounters = capabilityKey(
  "abilities_on_play_distribute_advancement_counters",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(720),
    title: "One Stamp Will Do",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose exactly 2 different installed cards you control that can be advanced. Place 2 advancement counters on one of those cards and 1 advancement counter on the other.",
    localizations: {
      fr: {
        title: "Un seul tampon suffit",
        rulesText:
          "Choisissez exactement 2 cartes différentes installées que vous contrôlez et qui peuvent être avancées. Placez 2 pions d’avancement sur l’une et 1 pion d’avancement sur l’autre.",
      },
      de: {
        title: "Ein Stempel reicht",
        rulesText:
          "Wähle genau 2 verschiedene eigene installierte Karten, die entwickelt werden können. Lege 2 Entwicklungsmarker auf eine dieser Karten und 1 Entwicklungsmarker auf die andere.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-00f98ed2-6d66-4352-8d74-5a6c52122aac:8ec36949beaa3a94650448813273f58599a3fa0a8d1bd7df4f4e5eee52814a21",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 3 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: distributeAdvancementCounters,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "distribute_advancement_counters",
            amount: 3,
            target: "installed_advanceable_cards",
            distribution: "exactly_two_targets",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "strategic_role", role: "scoring_tool" },
      {
        kind: "line_support",
        lineKey: "corp.fast_advance",
        support: "supports",
      },
    ],
    capabilities: [
      {
        capabilityKey: distributeAdvancementCounters,
        annotations: [{ kind: "plan_owner", owner: "corp.score_agenda" }],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c49",
      setId: "maintenance-window",
      collectorNumber: "MW-C49",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
