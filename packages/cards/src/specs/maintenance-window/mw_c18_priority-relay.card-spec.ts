import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(671),
    title: "Priority Relay",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        actionLabel: "Priority Relay: Gain 2 credits",
      },
    ],
    rulesText:
      "1 action: Gain 2 credits.\n\nOverload: During a Runner run, as additional costs to rez your ice, derez another rezzed, non-overloaded ice you control on a different fort with a positive printed rez cost: Reduce the rez cost by that printed cost, by at most 4 credits and to a minimum of 0.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      de: {
        title: "Vorrangrelais",
        rulesText:
          "1 Aktion: Erhalte 2 Credits.\n\nÜberlastung: Während eines Runner-Runs, als zusätzliche Rezkosten eines eigenen ICE, derezze ein anderes eigenes gerezztes, nicht überlastetes ICE auf einem anderen Fort mit positiven gedruckten Rezkosten: Senke die Rezkosten um diese Kosten, höchstens um 4 Credits und mindestens auf 0.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Vorrangrelais: Erhalte 2 Credits",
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
        reference: "card:mw-c18",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c18:ee5919d3ed76d87d7a0acf611f73b647f927acd45865b75d7a78f2686fbcbd6b",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:a0cac85c-0cc8-4508-a929-55bb5bae8871",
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
      strength: {
        kind: "not_applicable",
      },
    },
    unique: {
      kind: "unique_by_title",
      controller: "corp",
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("derez_other_fort_ice_for_discount"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "derez_other_fort_ice_for_rez_discount",
        timing: "during_runner_run",
        target: "installed_own_ice",
        donor: "active_rezzed_own_ice_on_other_target_fort",
        maximumDiscount: 4,
        cost: {
          kind: "enter_maintenance",
          amount: 1,
        },
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "gain_credits",
      },
      { kind: "plan_role", role: "remote_asset_economy" },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "engine_anchor",
        roleDetail: "installed_economy_engine",
        confidence: "high",
        rationale:
          "An unconditional action gains two general credits. Preparation must pay its current rez and preserve scoring/defense reserves; future uses are a bounded survival forecast.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c18",
      setId: "maintenance-window",
      collectorNumber: "MW-C18",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
