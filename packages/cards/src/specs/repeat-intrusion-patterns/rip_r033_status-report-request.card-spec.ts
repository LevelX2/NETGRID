import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1210),
    title: "Status Report Request",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on HQ. If the run is successful, do not access any cards. Instead, for the rest of the turn reduce the strength of all ice on R&D by 2.",
    localizations: {
      de: {
        title: "Statusbericht anfordern",
        rulesText:
          "Führe einen Run auf HQ durch. Ist er erfolgreich, greife auf keine Karten zu. Senke stattdessen für den Rest des Zuges die Stärke aller ICE an F&E um 2.",
      },
      fr: {
        title: "Demande de rapport d’état",
        rulesText:
          "Effectuez un piratage contre le HQ. S’il réussit, n’accédez à aucune carte. À la place, réduisez de 2 la force de toutes les glaces protégeant la R&D jusqu’à la fin du tour.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r033--statusbericht-anfordern--status-report-request",
        note: "RIP-R033, Original-PDF S. 5, Zeile 1 Spalte 1. Ein tatsächlicher HQ-Erfolg ersetzt den gesamten Zugriff. Die fortgebundene Reduktion gilt bis zum Zugende auch nach dem Run; sie ist keine Offenlegung.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_replace_hq_access_with_rd_ice_reduction",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "central_server", server: "hq" },
            successfulRunAccessReplacement: "reduce_fort_ice_strength_for_turn",
            successfulRunFortIceStrengthReduction: {
              serverId: "rd",
              amount: 2,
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
      printingId: "repeat_intrusion_patterns_rip-r033",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R033",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
