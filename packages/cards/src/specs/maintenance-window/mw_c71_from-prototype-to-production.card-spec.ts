import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1246),
    title: "From Prototype to Production",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, you may install 1 piece of ice from HQ at normal installation costs without spending an additional action.\nIf you already had a research agenda in your score area immediately before scoring this agenda, you may choose any position at the chosen data fort for this installation.",
    localizations: {
      fr: {
        title: "Du prototype à la production",
        rulesText:
          "Lorsque vous marquez cet Agenda, vous pouvez installer 1 glace du HQ à son coût d’installation normal, sans dépenser d’action supplémentaire.\nSi, juste avant de marquer cet Agenda, vous aviez déjà un Agenda Recherche dans votre zone de score, vous pouvez installer cette glace à n’importe quelle position du fort choisi.",
      },
      de: {
        title: "Vom Versuch in die Serie",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du 1 ICE aus HQ ohne zusätzliche Aktion zu normalen Installationskosten installieren.\nFalls unmittelbar vor dieser Wertung bereits eine Forschungsagenda in deinem Punktebereich lag, darfst du für diese Installation jede Position am gewählten Datenfort wählen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-c0f31d2a-efdb-47c3-a6e4-cef9daf9d005:fccc7b301b554667af19ab2c1de48dfa4b94ca03f37ca15e0e8efcd2624408ff",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["research"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey(
        "scored_agenda_install_hq_ice_on_distinct_forts",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "score_install_hq_ice_on_distinct_forts",
      sourceZone: "hq",
      maxCards: 1,
      anyPositionIfPreviouslyScoredSubtype: "research",
      payNormalInstallCosts: true,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_scoring_remote" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c71",
      setId: "maintenance-window",
      collectorNumber: "MW-C71",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
