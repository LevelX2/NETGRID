import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(626),
    title: "Security Zone",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Other nodes and upgrades installed in this data fort cost the Runner 3 additional credits to trash when accessed.",
    flavorText: "“Taking it costs extra.”",
    localizations: {
      de: {
        title: "Sicherheitszone",
        rulesText:
          "Andere auf diesem Datenfort installierte Datenknoten und Upgrades kosten den Runner beim Zugriff 3 Credits mehr zum Trashen.",
        flavorText: "„Mitnehmen kostet extra.“",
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
          "studio:card:mw-c22:92dd882b2d6df6383a6dbbc3d5377833c438d1bc26694c2c114b2238fdec84d7",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["access_control"],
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
    modifiers: [
      {
        kind: "trash_cost",
        operation: "increase",
        amount: 3,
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
        amount: 3,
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
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_upgrade_tax",
      },
      {
        kind: "plan_role",
        role: "protect_remote",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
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
