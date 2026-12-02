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
      "Play only during your main phase outside a run.\n\nChoose an installed overloaded card you control with a printed maintenance credit cost. Pay that cost reduced by 2, to a minimum of 1 credit, without cost modifiers. Remove its overload counter.",
    localizations: {
      de: {
        title: "Generalüberholung",
        rulesText:
          "Spiele nur im eigenen Hauptzug außerhalb eines Runs.\n\nWähle eine eigene installierte überlastete Karte mit gedruckten Wartungscredits. Bezahle diese Credits, verringert um 2, mindestens 1 Credit, ohne Kostenmodifikatoren. Entferne ihren Überlastungsmarker.",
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
            maxTargets: 1,
            excludeSource: true,
            payment: {
              kind: "printed_repair_credits",
              reductionPerTarget: 2,
              minimumPerTarget: 1,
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
