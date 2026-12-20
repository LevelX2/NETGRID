import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(711),
    title: "Tuning Fork",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: If this icebreaker's strength is sufficient, break 1 or 2 subroutines on the code gate you are encountering.\n2 credits: +1 strength for this encounter.",
    flavorText: "One note. Two locks listened.",
    localizations: {
      fr: {
        title: "Diapason",
        rulesText:
          "1 crédit : si la force de ce brise-glace est suffisante, neutralisez 1 ou 2 routines de la Porte de code que vous rencontrez.\n2 crédits : +1 en force pour cette rencontre.",
        flavorText: "Une seule note. Deux serrures ont écouté.",
      },
      de: {
        title: "Stimmgabel",
        rulesText:
          "1 Credit: Brich bei ausreichender Stärke 1 oder 2 Subroutinen des Code-Tors, dem du begegnest.\n2 Credits: +1 Stärke für diese Begegnung.",
        flavorText: "Ein Ton. Zwei Schlösser hörten zu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-889b2171-ef4b-45a1-be3d-1fcebfb54354:fbe46d44c3e55ffff81c0da79fb572e2afee279e5d3f292cb7ccb7795c845b1c",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_two_code_gate_subroutines"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "ice_subtype", subtype: "code_gate" },
        count: 2,
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("pump_strength_one"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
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
      printingId: "maintenance_window_mw-r41",
      setId: "maintenance-window",
      collectorNumber: "MW-R41",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
