import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1320),
    title: "We Rebuild the Net",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Redistribute up to 4 of your installed pieces of ice among existing data forts in any order. Pay no installation costs and retain their rez status. Remove all wear counters from these pieces of ice. Then you may rez one of those pieces of ice at a 6-credit discount, to a minimum of 0 credits.",
    localizations: {
      fr: {
        title: "Nous reconstruisons le réseau",
        rulesText:
          "Répartissez jusqu’à 4 de vos glaces installées entre les forts de données existants, dans l’ordre de votre choix. Ne payez aucun coût d’installation et ne changez pas leur état rezzé ou non rezzé. Retirez tous leurs marqueurs de tension. Vous pouvez ensuite rezzer l’une d’elles en payant 6 crédits de moins (minimum 0 crédit).",
      },
      de: {
        title: "Wir bauen das Netz neu",
        rulesText:
          "Verteile bis zu 4 eigene installierte ICE in beliebiger Reihenfolge auf bestehende eigene Forts. Zahle keine Installationskosten. Der Rezstatus bleibt dabei erhalten. Entferne alle Verschleißmarker von diesen ICE. Danach darfst du 1 dieser ICE für 6 Credits weniger rezzen, mindestens für 0 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "maintenance-window-166:847233424b09f75f301362ba7086cfe38c5f5eaf:E5",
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
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 8 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("redistribute_installed_corp_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "redistribute_installed_corp_ice",
            maximumIce: 4,
            rezReduction: 6,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c82",
      setId: "maintenance-window",
      collectorNumber: "MW-C82",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
