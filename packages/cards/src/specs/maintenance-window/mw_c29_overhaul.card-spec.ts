import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(669),
    title: "Overhaul",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose one:\n• For 1 installed overloaded card you control, pay its printed maintenance cost minus 2 credits (minimum 0 credits, no other modifiers). Then remove its overload counter.\n• Repair: Remove 1 or 2 wear counters from 1 installed ICE you control.",
    localizations: {
      fr: {
        title: "Révision complète",
        rulesText:
          "Choisissez :\n• Pour 1 carte installée surchargée que vous contrôlez, payez son coût de Maintenance imprimé en crédits, moins 2 (minimum 0, aucun autre modificateur). Retirez ensuite son pion Surcharge.\n• Réparation : Retirez 1 ou 2 marqueurs de tension de 1 glace installée que vous contrôlez.",
      },
      de: {
        title: "Generalüberholung",
        rulesText:
          "Wähle eins:\n• Für 1 eigene installierte überlastete Karte: Zahle die gedruckten Wartungscredits −2 (mind. 0, keine weiteren Änderungen). Entferne dann den Überlastungsmarker.\n• Reparatur an 1 eigenen installierten ICE: Entferne 1 oder 2 Verschleißmarker.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "mw_c29_overhaul",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c29:7a0e196acdd990d2701b2c20344284d8e30fea42a2c9b4963d858d02bff845dd",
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
      playCost: {
        kind: "fixed",
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_repair_maintained_cards",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "repair_maintained_cards",
            minTargets: 1,
            alternativeIceRepair: { counterType: "strain", maxCounters: 2 },
            maxTargets: 1,
            excludeSource: true,
            payment: {
              kind: "printed_repair_credits",
              reductionPerTarget: 2,
              minimumPerTarget: 0,
              modifiers: "ignore",
            },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_c29_overhaul",
      setId: "maintenance-window",
      collectorNumber: "MW-C29",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
