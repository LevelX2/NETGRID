import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1225),
    title: "Spindle S-2",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you install a piece of hardware, Spindle S-2 gets +2 strength until the end of the turn.\n1 credit: Break 1 code gate subroutine.\n1 credit: +1 strength for this encounter.",
    localizations: {
      fr: {
        title: "Spindle S-2",
        rulesText:
          "Chaque fois que vous installez un matériel, Spindle S-2 gagne +2 en force jusqu’à la fin du tour.\n1 crédit : Neutralisez 1 routine d’une Porte de code.\n1 crédit : +1 en force pour cette rencontre.",
      },
      de: {
        title: "Spindel S-2",
        rulesText:
          "Immer wenn du Hardware installierst, erhält Spindel S-2 bis Zugende +2 Stärke.\n1 Credit: Brich 1 Code-Tor-Subroutine.\n1 Credit: +1 Stärke für diese Begegnung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-995aa703-5800-480a-82b6-b8e1cc6a4e24:ed5166dcd2a52249a943ae8c75b9eafc9a711d92f40bf43620ea281652400333",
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
    modifiers: [
      {
        kind: "icebreaker_strength",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        target: "source_active_installed_icebreaker",
        condition: {
          kind: "installed_card_this_turn",
          cardType: "hardware",
          triggerPerInstallation: true,
        },
        visibility: "public",
      },
    ],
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
        cost: { kind: "credit", amount: 1 },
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
      printingId: "maintenance_window_mw-r62",
      setId: "maintenance-window",
      collectorNumber: "MW-R62",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
