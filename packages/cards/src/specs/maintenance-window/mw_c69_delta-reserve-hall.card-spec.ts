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
      "When you score this agenda, you may place up to 2 ice from Archives face up on it as spare parts.\nThese spare parts are not installed; their abilities are inactive.\nWhile this agenda is in your score area, at the start of your turn you may install 1 of its spare parts at no additional action cost. Reduce its installation cost by 2 credits, to a minimum of 0.\nWhen this agenda leaves your score area, put its remaining spare parts face up in Archives.",
    localizations: {
      de: {
        title: "Reservehalle Delta",
        rulesText:
          "Wenn du diese Agenda wertest, darfst du bis zu 2 ICE aus dem Archiv offen als Ersatzteile auf sie legen.\nDiese Ersatzteile sind nicht installiert; ihre Fähigkeiten sind inaktiv.\nSolange diese Agenda in deinem Punktebereich liegt, darfst du zu Beginn deines Zuges 1 ihrer Ersatzteile ohne zusätzliche Aktion installieren. Senke dabei seine Installationskosten um 2 Credits, mindestens auf 0.\nWenn diese Agenda deinen Punktebereich verlässt, lege ihre verbleibenden Ersatzteile offen ins Archiv.",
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
      fromZone: "archives",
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
