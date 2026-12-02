import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

/** Canonical Maintenance Window revision 1398ce81-6442-4dd9-bb33-57eba847b47a. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(651),
    title: "Front Money",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Gain 2 credits.\n\nOverload: 1 action: Gain 4 credits and initiate a run. Use only if you can initiate a legal run after gaining the credits. Pay normal run initiation costs; you may use the credits gained to do so.\n\nMaintenance: 1 action + 3 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_gain_credits",
        ),
        actionLabel: "Gain 2 credits",
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_gain_credits_make_run",
        ),
        actionLabel: "Gain 4 credits and initiate a run",
      },
    ],
    localizations: {
      de: {
        title: "Vorschuss",
        rulesText:
          "1 Aktion: Erhalte 2 Credits.\n\nÜberlastung: 1 Aktion: Erhalte 4 Credits und beginne einen Run. Nur wenn du nach dem Geldgewinn einen legalen Run beginnen kannst. Bezahle die normalen Runstartkosten; dafür darfst du die erhaltenen Credits verwenden.\n\nWartung: 1 Aktion + 3 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_gain_credits",
            ),
            actionLabel: "Erhalte 2 Credits",
          },
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_gain_credits_make_run",
            ),
            actionLabel: "Erhalte 4 Credits und beginne einen Run",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r21",
        note: "Revision 1398ce81-6442-4dd9-bb33-57eba847b47a",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r21:4cc15d3cb27fb07da8780c6264a31f43d89d354dcfc30d11ac02144b3c3a9eeb",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    maintenance: {
      repair: { actions: 1, credits: 3, timing: "owner_main_outside_run" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_gain_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_gain_credits_make_run",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "enter_maintenance", amount: 1 },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 4,
            visibility: "public",
          },
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r21",
      setId: "maintenance-window",
      collectorNumber: "MW-R21",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
