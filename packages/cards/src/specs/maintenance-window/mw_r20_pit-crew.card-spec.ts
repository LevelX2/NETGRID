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
        actionLabel: "Remove overload from two other cards",
      },
    ],
    rulesText:
      "Normal maintenance of your other cards costs 1 credit less, to a minimum of 1 credit.\nOverload: 1 action + 2 credits: Remove the overload counters from exactly 2 different other installed overloaded cards you control.\nMaintenance: 1 action + 2 credits.\n(Overload counter: no active abilities.)",
    localizations: {
      fr: {
        title: "Équipe des stands",
        rulesText:
          "La Maintenance normale de vos autres cartes coûte 1 crédit de moins, jusqu’à un minimum de 1 crédit.\nSurcharge : 1 action + 2 crédits : Retirez les pions Surcharge d’exactement 2 autres cartes installées distinctes et surchargées que vous contrôlez.\nMaintenance : 1 action + 2 crédits.\n(Pion Surcharge : aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_runner_main_repair_maintained_cards"),
            actionLabel: "Retirer la Surcharge de deux autres cartes",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_repair_maintained_cards",
            ),
            actionLabel: "Überlastung von zwei anderen Karten entfernen",
          },
        ],
        title: "Boxenteam",
        rulesText:
          "Normale Wartung deiner anderen Karten kostet 1 Credit weniger, mindestens 1 Credit.\nÜberlastung: 1 Aktion + 2 Credits: Entferne die Überlastungsmarker von genau 2 verschiedenen anderen eigenen installierten überlasteten Karten.\nWartung: 1 Aktion + 2 Credits.\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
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
      subtypes: ["connection"],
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
            minTargets: 2,
            maxTargets: 2,
            excludeSource: true,
            payment: {
              kind: "fixed_per_target",
              credits: 1,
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
