import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(629),
    title: "Lattice",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: Break a code gate subroutine.\n\n2 credits: +3 strength for the current encounter.",
    flavorText: "No knot is as tight as it looks.",
    localizations: {
      fr: {
        title: "Treillis",
        rulesText:
          "1 crédit : Neutralisez une routine d’une Porte de code.\n\n2 crédits : +3 en force pour la rencontre en cours.",
        flavorText: "Aucun nœud n’est aussi serré qu’il en a l’air.",
      },
      de: {
        title: "Flechtwerk",
        rulesText:
          "1 Credit: Brich eine Code-Tor-Subroutine.\n\n2 Credits: +3 Stärke für die aktuelle Begegnung.",
        flavorText: "Kein Knoten ist so fest, wie er aussieht.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "maintenance_window_basic_lattice",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r01:43faed20ad6d45c2f3cda6c64e7a787aceb2e0521ea948ab9b5ab8ee364f8e74",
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
      strength: {
        kind: "fixed",
        value: 1,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "code_gate",
        },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 2,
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
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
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
      printingId: "maintenance_window_basic_lattice",
      setId: "maintenance-window",
      collectorNumber: "MW-R01",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
