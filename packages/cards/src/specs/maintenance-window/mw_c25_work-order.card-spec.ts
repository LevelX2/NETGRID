import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(649),
    title: "Work Order",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Rez an installed, unrezzed piece of ice you control. Reduce the credit cost of that rez by 3 credits, to a minimum of 0.",
    localizations: {
      de: {
        title: "Arbeitsauftrag",
        rulesText:
          "Rezze ein installiertes, ungerezztes ICE unter deiner Kontrolle. Verringere die Creditkosten für diesen Rez um 3 Credits, mindestens auf 0.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c25",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c25:05d105b4e49498002d7d7ace5f13741f831e29c50fd5fddeee4b37f496d1fe15",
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
          "abilities_on_play_rez_ice_with_credit_reduction",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "rez_installed_ice_with_credit_reduction",
            target: "chosen_own_unrezzed_installed_ice",
            reduction: 3,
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
      printingId: "maintenance_window_mw-c25",
      setId: "maintenance-window",
      collectorNumber: "MW-C25",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
