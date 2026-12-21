import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(710),
    title: "Crowbar",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: Break 1 wall subroutine.\n\n2 credits: +2 strength for this encounter.\n\nOverload: 1 credit: Break all remaining wall subroutines.\n\nMaintenance: 1 action + 2 credits.\n\n(Overload counter: no active abilities.)",
    localizations: {
      fr: {
        title: "Pied-de-biche",
        rulesText:
          "1 crédit : neutralisez 1 routine d’un Mur.\n\n2 crédits : +2 en force pour cette rencontre.\n\nSurcharge : 1 crédit : neutralisez toutes les routines restantes du Mur.\n\nMaintenance : 1 action + 2 crédits.\n\n(Pion Surcharge : aucune capacité active.)",
      },
      de: {
        title: "Brechstange",
        rulesText:
          "1 Credit: Brich 1 Mauer-Subroutine.\n\n2 Credits: +2 Stärke für diese Begegnung.\n\nÜberlastung: 1 Credit: Brich alle übrigen Mauer-Subroutinen.\n\nWartung: 1 Aktion + 2 Credits.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e0034d7d-d256-494f-8c71-bb45b3dbe9f3:8ed4f8d9f2ef55cfd515d42a28da14b348401fe9c3553631359ecba12db082df",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker", "worm"],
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
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "wall",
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
        amount: 2,
        duration: "current_encounter",
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey(
          "icebreaker_abilities_maintenance_break_subroutines",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "ice_subtype", subtype: "wall" },
        breakTarget: "all_matching_subroutines",
        additionalCost: { kind: "enter_maintenance", amount: 1 },
        visibility: "public",
      },
    ],
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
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
      printingId: "maintenance_window_mw-r40",
      setId: "maintenance-window",
      collectorNumber: "MW-R40",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
