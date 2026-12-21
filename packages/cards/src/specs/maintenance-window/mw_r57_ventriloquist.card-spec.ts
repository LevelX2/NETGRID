import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1219),
    title: "Ventriloquist",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: Break 1 code gate subroutine.\n2 credits: +3 strength for this encounter.\nOverload: At the start of a trace against you, before payments: +4 link for this trace.\nMaintenance: 1 action + 2 credits.\n\n(Overload counter: no active abilities.)",
    localizations: {
      fr: {
        title: "Ventriloque",
        rulesText:
          "1 crédit : neutralisez 1 routine d’une Porte de code.\n2 crédits : +3 en force pour cette rencontre.\nSurcharge : au début d’une Trace vous visant, avant les paiements : +4 au Lien pour cette Trace.\nMaintenance : 1 action + 2 crédits.\n\n(Pion Surcharge : aucune capacité active.)",
      },
      de: {
        title: "Bauchredner",
        rulesText:
          "1 Credit: Brich 1 Code-Tor-Subroutine.\n2 Credits: +3 Stärke für diese Begegnung.\nÜberlastung: Zu Beginn eines Aufspürversuchs gegen dich, vor den Zahlungen: +4 Link für diesen Versuch.\nWartung: 1 Aktion + 2 Credits.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "maintenance_window_mw-r57" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-91cb2122-ed20-47b4-beba-00a6fd808a76:37da1ca1e266025be15dc26e5a594a6ce8e914a780b449e87a6a10fdb83e670b",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 4,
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
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "ice_subtype", subtype: "code_gate" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 3,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey("trace_start_link"),
        addressability: ["plan", "quote", "debug"],
        kind: "activated",
        timing: "trace_start_window",
        costs: [{ kind: "enter_maintenance", amount: 1 }],
        effects: [
          { kind: "increase_trace_link", amount: 4, visibility: "public" },
        ],
      },
    ],
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "plan_role", role: "trace_defense" },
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
      printingId: "maintenance_window_mw-r57",
      setId: "maintenance-window",
      collectorNumber: "MW-R57",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
