import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(667),
    title: "On All Fronts",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score On All Fronts, you may install up to 2 pieces of ice from HQ, no more than one on each data fort. Pay the normal installation costs.",
    flavorText: "Two sites. The same rain. No delays.",
    localizations: {
      fr: {
        title: "Sur tous les fronts",
        rulesText:
          "Lorsque vous marquez « Sur tous les fronts », vous pouvez installer jusqu’à 2 glaces du HQ, au plus une sur chaque fort de données. Payez les coûts d’installation normaux.",
        flavorText: "Deux sites. La même pluie. Aucun retard.",
      },
      de: {
        title: "An allen Fronten",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du bis zu 2 ICE aus HQ installieren, höchstens eines auf jedem Datenfort. Bezahle die normalen Installationskosten.",
        flavorText: "Zwei Baustellen. Derselbe Regen. Kein Aufschub.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "mw_c03_network_expansion",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c03:3332a45670c516a1862fafcef36fd657ce253ba1f87925162e729b3433f395c6",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("scored_agenda_install_hq_ice_on_distinct_forts"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "score_install_hq_ice_on_distinct_forts",
      sourceZone: "hq",
      maxCards: 2,
      payNormalInstallCosts: true,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_c03_network_expansion",
      setId: "maintenance-window",
      collectorNumber: "MW-C03",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
