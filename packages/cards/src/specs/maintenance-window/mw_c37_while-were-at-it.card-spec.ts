import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(696),
    title: "While We're at It",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose 1 or 2 different installed overloaded cards you control with printed maintenance credit costs. Pay the sum of their printed maintenance credit costs without cost modifiers. Remove their overload counters. If you restored 2 cards this way, you may remove 1 wear counter from 1 piece of ice you control.",
    localizations: {
      de: {
        title: "In einem Aufwasch",
        rulesText:
          "Wähle 1 oder 2 verschiedene eigene installierte überlastete Karten mit gedruckten Wartungscreditkosten. Bezahle die Summe ihrer gedruckten Wartungscredits ohne Kostenänderungen. Entferne ihre Überlastungsmarker. Falls du so 2 Karten wiederhergestellt hast, darfst du 1 Verschleißmarker von 1 eigenen ICE entfernen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-10fd8490-22ff-4681-9d6b-105b708eee83:6fa286a7fd8c7c397be0a2c5b7e290bb0799fc16156dc711b50d1471f4a91731",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_repair_maintained_cards_then_draw",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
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
            optionalIceRepairAfterTwo: true,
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
      printingId: "maintenance_window_mw-c37",
      setId: "maintenance-window",
      collectorNumber: "MW-C37",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
