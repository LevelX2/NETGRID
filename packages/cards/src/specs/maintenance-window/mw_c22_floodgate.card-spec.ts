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
      "Other nodes and upgrades installed in this data fort cost the Runner 3 additional credits to trash when accessed. The first time the Runner trashes another installed card in this data fort during a run, you may pay 1 credit to do 1 Net damage. Limit once per run across all copies.",
    flavorText: "“Taking it costs extra.”",
    localizations: {
      fr: {
        title: "Zone de sécurité",
        rulesText:
          "Pour effacer les autres Nodes et mises à niveau installés dans ce fort de données auxquels il accède, le Runner doit payer 3 crédits supplémentaires. La première fois pendant un piratage qu’il efface une autre carte installée dans ce fort, vous pouvez payer 1 crédit pour infliger 1 dégât réseau. Limite d’une fois par piratage, tous exemplaires confondus.",
        flavorText: "« L’emporter coûte plus cher. »",
      },
      de: {
        title: "Sicherheitszone",
        rulesText:
          "Andere auf diesem Datenfort installierte Datenknoten und Upgrades kosten den Runner beim Zugriff 3 Credits mehr zum Trashen. Wenn der Runner in einem Run erstmals eine andere installierte Karte auf diesem Fort trasht, darfst du 1 Credit zahlen, um 1 Netzwerkschaden zu verursachen. Nur einmal pro Run über alle Exemplare.",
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
        rezCost: 5,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      on_first_other_corp_fort_card_trashed_during_run: {
        creditCost: 1,
        netDamage: 1,
        visibility: "public",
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
