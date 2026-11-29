import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(665),
    title: "Master Key",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "2 credits: Break one or more code gate subroutines on a single piece of ice.\n\n3 credits: +3 strength for the current encounter.",
    localizations: {
      de: {
        title: "Generalschlüssel",
        rulesText:
          "2 Credits: Brich eine oder mehrere Code-Gate-Subroutinen desselben ICE.\n\n3 Credits: +3 Stärke für die aktuelle Begegnung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r06",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r06:eade02cbd321e3c243fecf51821973b7284c733e0f2b706256569574496bb490",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:78270857-9cd8-4bcb-97fc-08e0faeeb392",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 6,
        memoryCost: 2,
        rezCost: null,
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
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_code_gate_subroutines"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 2,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "code_gate",
        },
        visibility: "public",
        breakTarget: "one_or_more_matching_subroutines",
      },
      {
        capabilityKey: capabilityKey("pump_strength_three"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 3,
        },
        amount: 3,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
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
      printingId: "maintenance_window_mw-r06",
      setId: "maintenance-window",
      collectorNumber: "MW-R06",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
