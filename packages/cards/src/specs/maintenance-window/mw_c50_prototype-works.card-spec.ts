import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(721),
    title: "Prototype Works",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("overload_place_advancement"),
        actionLabel: "Overload: place 2 advancement counters",
      },
    ],
    rulesText:
      "Your first 2 basic advance actions each turn of yours cost 1 credit less each, to a minimum of 0 credits.\nOverload: 1 action + 2 credits: Place 2 advancement counters on 1 card you control that can be advanced and has been continuously installed since the start of your turn.\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: 1 overload counter on this card; no active abilities.)",
    localizations: {
      de: {
        title: "Prototypenwerk",
        capabilityText: [
          {
            capabilityKey: capabilityKey("overload_place_advancement"),
            actionLabel: "Überlastung: 2 Entwicklungsmarker legen",
          },
        ],
        rulesText:
          "Die ersten 2 Grundaktionen Entwickeln in jedem deiner Züge kosten dich jeweils 1 Credit weniger, mindestens 0 Credits.\nÜberlastung: 1 Aktion + 2 Credits: Lege 2 Entwicklungsmarker auf 1 eigene Karte, die entwickelt werden kann und seit Beginn deines Zuges ununterbrochen installiert ist.\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-0b4bd54e-259c-462d-b7ef-60d3d736a6ea:7bc9e40dd9a93ca7b5ee983ebe6a93131b50db606c66bbd7fe1efacc7e213f35",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/maintenance-state.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "basic_advance_cost",
        operation: "reduce",
        amount: 1,
        firstActionsPerTurn: 2,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey("overload_place_advancement"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 2 },
          { kind: "enter_maintenance", amount: 1 },
        ],
        effects: [
          {
            kind: "distribute_advancement_counters",
            amount: 2,
            target: "installed_advanceable_cards",
            distribution: "single_target",
            installedSinceTurnStart: true,
            visibility: "public",
          },
        ],
      },
    ],
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c50",
      setId: "maintenance-window",
      collectorNumber: "MW-C50",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
