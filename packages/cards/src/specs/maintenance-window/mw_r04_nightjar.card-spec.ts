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
      "1 credit: Break a sentry subroutine.\n\n1 credit: +1 strength for this encounter.\n\nOverload: 1 credit: Break up to 2 sentry subroutines, ignoring strength.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      fr: {
        title: "Engoulevent",
        rulesText:
          "1 crédit : Neutralisez une routine d’une Sentinelle.\n\n1 crédit : +1 en force pour cette rencontre.\n\nSurcharge : 1 crédit : Neutralisez jusqu’à 2 routines d’une Sentinelle en ignorant la force.\n\nMaintenance : 1 action + 2 crédits : Retirez le pion Surcharge.\n\n(Surcharge : Placez 1 pion Surcharge sur cette carte ; aucune capacité active.)",
      },
      de: {
        title: "Nachtschwalbe",
        rulesText:
          "1 Credit: Brich 1 Wächter-Subroutine.\n\n1 Credit: +1 Stärke für diese Begegnung.\n\nÜberlastung: 1 Credit: Brich bis zu 2 Wächter-Subroutinen ohne Stärkevergleich.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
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
          "studio:card:mw-r04:f744213da2b4c9f50b47caca92ea1576431509d6a2162ea07f97329f0c570fda",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker", "killer"],
      numeric: {
        installCost: 6,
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
        count: 2,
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
