import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(677),
    title: "Pit Crew",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_repair_maintained_cards",
        ),
        actionLabel: "Perform maintenance on one or two other cards",
      },
    ],
    rulesText:
      "Normal maintenance credit costs of other cards you control are reduced by 1, to a minimum of 1 credit.\n\nOverload: During your main phase outside a run, 1 action and the full printed maintenance credit costs of 1 or 2 different other installed overloaded cards you control: Remove their overload counters. Cost modifiers do not apply to this payment.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_repair_maintained_cards",
            ),
            actionLabel: "Wartung von ein oder zwei anderen Karten durchführen",
          },
        ],
        title: "Boxenteam",
        rulesText:
          "Die normalen Wartungscredits anderer eigener Karten sind um 1 reduziert, mindestens auf 1 Credit.\n\nÜberlastung: Im eigenen Hauptzug außerhalb eines Runs, 1 Aktion und die vollen gedruckten Wartungscredits von 1 oder 2 verschiedenen anderen eigenen installierten überlasteten Karten: Entferne deren Überlastungsmarker. Kostenmodifikatoren gelten für diese Zahlung nicht.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r20",
        note: "Revision d7e683b0-275b-4be4-b760-506d3a7b86a5",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r20:04cd03cfb5f5a72f0ca5588fbf8a9a8ddad62a509ed107bc0e0e7b64b1ceffd2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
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
      controller: "runner",
    },
    modifiers: [
      {
        kind: "maintenance_repair_cost",
        operation: "reduce",
        amount: 1,
        minimum: 1,
        target: "other_own_installed_cards",
        activeWhile: "installed",
        sourceZone: "runner_installed",
        appliesTo: { side: "runner", repairAction: "normal" },
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_repair_maintained_cards",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
          {
            kind: "enter_maintenance",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "repair_maintained_cards",
            minTargets: 1,
            maxTargets: 2,
            excludeSource: true,
            payment: {
              kind: "printed_repair_credits",
              reductionPerTarget: 0,
              minimumPerTarget: 0,
              modifiers: "ignore",
            },
            visibility: "public",
          },
        ],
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
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r20",
      setId: "maintenance-window",
      collectorNumber: "MW-R20",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
