import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(679),
    title: "Arc Lamp",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action + 1 credit: Expose an unrezzed piece of ice.\n\nOverload: At run start, 1 credit: Expose 1 or 2 unrezzed pieces of ice on the attacked data fort.\n\nMaintenance: 1 action + 1 credit: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("expose_unrezzed_ice"),
        actionLabel: "Expose an unrezzed piece of ice",
      },
      {
        capabilityKey: capabilityKey("run_start_expose_ice"),
        actionLabel: "Expose up to two ice at run start",
      },
    ],
    localizations: {
      fr: {
        title: "Lampe à arc",
        rulesText:
          "1 action + 1 crédit : Exposez une glace non rezzée.\n\nSurcharge : Au début d’un piratage, 1 crédit : Exposez 1 ou 2 glaces non rezzées du fort de données attaqué.\n\nMaintenance : 1 action + 1 crédit : Retirez le pion Surcharge.\n\n(Surcharge : Placez 1 pion Surcharge sur cette carte ; aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("expose_unrezzed_ice"),
            actionLabel: "Exposer une glace non rezzée",
          },
          {
            capabilityKey: capabilityKey("run_start_expose_ice"),
            actionLabel: "Exposer jusqu’à deux glaces au début du piratage",
          },
        ],
      },
      de: {
        title: "Lichtbogenlampe",
        rulesText:
          "1 Aktion + 1 Credit: Decke 1 ungerezztes ICE auf.\n\nÜberlastung: Bei Runbeginn, 1 Credit: Decke 1 oder 2 ungerezzte ICE auf dem angegriffenen Fort auf.\n\nWartung: 1 Aktion + 1 Credit: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("expose_unrezzed_ice"),
            actionLabel: "Ungerezztes ICE exposen",
          },
          {
            capabilityKey: capabilityKey("run_start_expose_ice"),
            actionLabel: "Bis zu zwei ICE beim Runstart exposen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r08:3fa3911cc477ac67dfd56ad89ab19f82c25ee611dbeae84a568f8dfe07e32b67",
        note: "Canonical revision 967da5d0-a1ee-4867-babb-c838208fc022",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["detection"],
      numeric: {
        installCost: 2,
        memoryCost: 1,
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
    maintenance: {
      repair: {
        actions: 1,
        credits: 1,
        timing: "owner_main_outside_run",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("expose_unrezzed_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
          {
            kind: "credit",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "expose_installed_card",
            target: "chosen_installed_corp_card",
            scope: "any_installed",
            cardType: "ice",
            visibility: "public",
          },
        ],
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("run_start_expose_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "expose_unrezzed_ice_at_run_start",
        timing: "run_start_before_first_approach",
        costs: [
          {
            kind: "credit",
            amount: 1,
          },
          {
            kind: "enter_maintenance",
            amount: 1,
          },
        ],
        min: 1,
        max: 2,
        target: "unrezzed_ice_on_attacked_fort",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "information",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r08_arc_lamp",
      setId: "maintenance-window",
      collectorNumber: "MW-R08",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
