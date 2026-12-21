import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1243),
    title: "Delta Reserve Hall",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, you may place a total of up to 2 pieces of ice from HQ and/or Archives face up on it as spare parts.\n\nThese spare parts are not installed and their abilities are inactive.\n\nAt the start of your turn, you may install 1 of these spare parts at no additional action cost. Reduce its installation cost by 2 credits, to a minimum of 0 credits.",
    localizations: {
      fr: {
        title: "Halle de réserve Delta",
        rulesText:
          "Lorsque vous marquez cet Agenda, vous pouvez y placer jusqu’à 2 glaces au total, depuis le HQ et/ou les Archives, face visible, comme pièces de rechange.\n\nCes pièces de rechange ne sont pas installées et leurs capacités sont inactives.\n\nAu début de votre tour, vous pouvez installer 1 de ces pièces sans dépenser d’action supplémentaire. Réduisez son coût d’installation de 2 crédits, sans descendre sous 0.",
      },
      de: {
        title: "Reservehalle Delta",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du insgesamt bis zu 2 ICE aus HQ und/oder dem Archiv offen als Ersatzteile auf sie legen.\n\nDiese Ersatzteile sind nicht installiert und ihre Fähigkeiten sind inaktiv.\n\nZu Beginn deines Zuges darfst du 1 dieser Ersatzteile ohne zusätzliche Aktion installieren. Senke dabei seine Installationskosten um 2 Credits, jedoch nicht unter 0.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-ee632f7f-1ee2-4b23-8bde-7a04e14706ba:4f73031a8f7402827580d9f26b5977e69b968d2230f195203354a1214b2600ce",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpIceReserve: {
      capabilityKey: capabilityKey("score_archives_ice_reserve"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      availability: "corp_score_area",
      preparation: "on_score",
      fromZone: "hq_or_archives",
      target: "ice",
      capacity: 2,
      prepareActions: 0,
      installWindow: "start_of_owner_turn",
      installDiscount: 2,
      onSourceLeave: "return_to_archives_faceup",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "defensive_tool" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c69",
      setId: "maintenance-window",
      collectorNumber: "MW-C69",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
