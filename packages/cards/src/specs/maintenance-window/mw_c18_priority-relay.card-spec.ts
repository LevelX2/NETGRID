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
      "Action: Gain 2 credits.\n\nDuring a Runner run, as additional costs to rez ice you control, you may derez another rezzed ice you control on a different data fort and put Priority Relay into maintenance. The donor must not be in maintenance and must have a positive printed rez cost. Reduce this rez's credit cost by the donor's printed rez cost, to a maximum reduction of 4 and a minimum cost of 0.\n\nRepair: 1 action and 2 credits.",
    localizations: {
      de: {
        title: "Vorrangrelais",
        rulesText:
          "Eine Aktion: Erhalte 2 Credits.\n\nWährend eines Runner-Runs darfst du als zusätzliche Rezkosten eines eigenen ICE ein anderes eigenes gerezztes ICE ohne Wartungszustand auf einem anderen Datenfort derezzen und Vorrangrelais in Wartung versetzen. Der Spender muss positive gedruckte Rezkosten haben. Verringere die Creditkosten dieses Rez um die gedruckten Rezkosten des Spenders, höchstens um 4 Credits, mindestens auf 0.\n\nReparatur: 1 Aktion und 2 Credits.",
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
