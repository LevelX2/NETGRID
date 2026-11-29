import { cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(626),
    title: "Floodgate",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Other nodes and upgrades on this data fort cost the Runner 1 additional credit to trash when accessed.\n\nWhen the Runner accesses one of those cards, before they decide whether to trash it, you may put Floodgate into maintenance as a cost. For this single access, Floodgate's surcharge is 4 credits instead and lasts until that access ends even if Floodgate is disabled or leaves play.\n\nRepair: 1 action and 2 credits.",
    localizations: {
      de: {
        title: "Flutschott",
        rulesText:
          "Andere Nodes und Upgrades auf diesem Datenfort kosten den Runner beim Zugriff 1 Credit mehr zum Trashing.\n\nWenn der Runner auf eine dieser Karten zugreift, bevor er über ihr Trashing entscheidet, darfst du Flutschott als Kosten in Wartung versetzen. Für diesen einzelnen Zugriff beträgt Flutschotts Zuschlag stattdessen 4 Credits und gilt bis zum Ende dieses Zugriffs auch bei Abschaltung oder Entfernen von Flutschott.\n\nReparatur: 1 Aktion und 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "maintenance_window_pilot_006_floodgate",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c22:e3c7b67f7de4d515f27faff2ee9ca4a3861d0835e87cd6c17bea3403be8933dd",
      },
      {
        source: "project_ruling",
        reference:
          "maintenance-prototype-contract-v1:mw-c22-maintenance-prototype:1",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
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
      accessProtection: {
        timing: "before_runner_trash_decision",
        targets: "other_installed_nodes_and_upgrades_on_source_fort",
        cost: {
          kind: "enter_maintenance",
        },
        contribution: {
          amount: 4,
          duration: "current_access",
          replacesOwnPassive: true,
        },
      },
    },
    modifiers: [
      {
        kind: "trash_cost",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: {
          cardType: "asset",
        },
        sameServerAsSource: true,
      },
      {
        kind: "trash_cost",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: {
          cardType: "upgrade",
        },
        sameServerAsSource: true,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_pilot_006_floodgate",
      setId: "maintenance-window",
      collectorNumber: "MW-C22",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
