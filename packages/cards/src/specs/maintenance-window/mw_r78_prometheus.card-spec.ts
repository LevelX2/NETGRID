import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1322),
    title: "Prometheus",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: Break 1 subroutine of any ice.\n\n1 credit: +2 strength for this encounter.\n\nIf you used Prometheus to break every subroutine of a piece of ice, put 1 strain counter on that ice at the end of the encounter.",
    localizations: {
      de: {
        title: "Prometheus",
        rulesText:
          "1 Credit: Brich 1 Subroutine eines beliebigen ICE.\n\n1 Credit: +2 Stärke für diese Begegnung.\n\nHast du mit Prometheus sämtliche Subroutinen eines ICE gebrochen, lege am Ende dieser Begegnung 1 Verschleißmarker darauf.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-r78" },
      {
        source: "project_ruling",
        reference:
          "maintenance-window:847233424b09f75f301362ba7086cfe38c5f5eaf:cost-curve-draft:E7",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 12,
        memoryCost: 3,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 5 },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "any" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 1 },
        amount: 2,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
    encounterCompletionIceCounters: {
      when: "all_subroutines_broken_by_source",
      counterType: "strain",
      amount: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r78",
      setId: "maintenance-window",
      collectorNumber: "MW-R78",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
