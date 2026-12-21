import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(648),
    title: "For a Brighter Future",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, you may draw up to 3 cards.",
    flavorText: "The posters showed the new skyline. The former residents were nowhere to be seen.",
    localizations: {
      fr: {
        title: "Pour un avenir meilleur",
        rulesText:
          "Lorsque vous marquez cet Agenda, vous pouvez piocher jusqu’à 3 cartes.",
        flavorText: "Les affiches montraient les nouveaux immeubles. Les anciens habitants avaient disparu.",
      },
      de: {
        title: "Für eine bessere Zukunft",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du bis zu 3 Karten ziehen.",
        flavorText: "Die Plakate zeigten die neue Skyline. Die bisherigen Bewohner kamen nicht vor.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c05",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c05:2104e9848f1c4b212c79bdfb30801721930350b79cf5db3d1a5d1d1f3441d088",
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
        advancementRequirement: 6,
        agendaPoints: 4,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("scored_agenda_optional_draw_on_score"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "optional_draw_on_score",
      maximum: 3,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "score_next_turn",
      },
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
      printingId: "maintenance_window_mw-c05",
      setId: "maintenance-window",
      collectorNumber: "MW-C05",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
