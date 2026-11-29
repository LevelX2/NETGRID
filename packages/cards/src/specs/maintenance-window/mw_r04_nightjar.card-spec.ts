import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(660),
    title: "Nightjar",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "2 credits: Break a sentry subroutine.\n\n1 credit: +1 strength for the current encounter.\n\nDuring an encounter with a sentry: Pay 1 credit and put Nightjar into maintenance as costs: Break exactly one unbroken sentry subroutine on the encountered ice without comparing Nightjar's strength to that ice's strength.\n\nRepair — Only while Nightjar is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    localizations: {
      de: {
        title: "Nachtschwalbe",
        rulesText:
          "2 Credits: Brich eine Sentry-Subroutine.\n\n1 Credit: +1 Stärke für die aktuelle Begegnung.\n\nWährend einer Begegnung mit einem Sentry: 1 Credit, versetze Nachtschwalbe als Kosten in Wartung: Brich genau eine noch ungebrochene Sentry-Subroutine des angetroffenen ICE, ohne die Stärke von Nachtschwalbe mit dessen Stärke zu vergleichen.\n\nReparatur — Nur solange Nachtschwalbe installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende ihre Wartung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "mw_r04_nightjar",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r04:3e57ef4bbc042c155905aed858bafaa869eb5862de1c3856697632f0c3a2c181",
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
          amount: 1,
        },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey(
          "icebreaker_abilities_maintenance_break_subroutine",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "sentry",
        },
        visibility: "public",
        strengthRequirement: "ignore",
        additionalCost: {
          kind: "enter_maintenance",
          amount: 1,
        },
      },
    ],
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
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
      printingId: "mw_r04_nightjar",
      setId: "maintenance-window",
      collectorNumber: "MW-R04",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
