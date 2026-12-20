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
    flavorText: "The key ring was empty. He had everything he needed.",
    localizations: {
      fr: {
        title: "Clé maîtresse",
        rulesText:
          "2 crédits : Neutralisez une ou plusieurs routines d’une Porte de code sur une même glace.\n\n3 crédits : +3 en force pour la rencontre en cours.",
        flavorText: "Le trousseau était vide. Il avait tout ce qu’il lui fallait.",
      },
      de: {
        title: "Generalschlüssel",
        rulesText:
          "2 Credits: Brich eine oder mehrere Code-Tor-Subroutinen desselben ICE.\n\n3 Credits: +3 Stärke für die aktuelle Begegnung.",
        flavorText: "Der Schlüsselbund war leer. Er hatte alles dabei.",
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
          "studio:card:mw-r06:80c775550ef9bf5732f8c0d630cd742bcb73328617b8a06d2de3a30dc9b7766a",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:258ee66d-06af-4711-8bea-d753168f7268",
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
