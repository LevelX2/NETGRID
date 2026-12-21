import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(631),
    title: "Fencer",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "2 credits: Break a sentry subroutine.\n\n2 credits: +3 strength for the current encounter.",
    flavorText: "A polite bow. Then the line was clear.",
    localizations: {
      fr: {
        title: "Escrimeur",
        rulesText:
          "2 crédits : Neutralisez une routine d’une Sentinelle.\n\n2 crédits : +3 en force pour la rencontre en cours.",
        flavorText: "Un salut poli. Puis la voie était libre.",
      },
      de: {
        title: "Fechter",
        rulesText:
          "2 Credits: Brich eine Wächter-Subroutine.\n\n2 Credits: +3 Stärke für die aktuelle Begegnung.",
        flavorText: "Eine höfliche Verbeugung. Dann war die Linie frei.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "maintenance_window_basic_fencer",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r03:e704b9772a3bea2c079a2814c43a30f004d623562baad600298ecef8a6e9fcf2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker", "killer"],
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
        value: 2,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 2,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "sentry",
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
      printingId: "maintenance_window_basic_fencer",
      setId: "maintenance-window",
      collectorNumber: "MW-R03",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
