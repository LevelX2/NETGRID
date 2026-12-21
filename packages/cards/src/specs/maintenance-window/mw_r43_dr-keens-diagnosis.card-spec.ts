import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(713),
    title: "Dr. Keen's Diagnosis",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While you are encountering ICE with at least 1 wear counter, your active installed icebreakers get +2 strength.",
    flavorText: "Keen did not need a floor plan. The cracks were enough.",
    localizations: {
      fr: {
        title: "Diagnostic du Dr Keen",
        rulesText:
          "Tant que vous rencontrez une glace qui porte au moins 1 marqueur de tension, vos brise-glaces actifs installés gagnent +2 en force.",
        flavorText: "Keen n’avait pas besoin de plan. Les fissures lui suffisaient.",
      },
      de: {
        title: "Dr. Keens Diagnose",
        rulesText:
          "Solange du ICE mit mindestens 1 Verschleißmarker begegnest, erhalten deine aktiven installierten ICE-Brecher +2 Stärke.",
        flavorText: "Keen brauchte keinen Plan der Anlage. Die Risse reichten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-b5718873-bf5f-4186-b443-2bc5ab2023e0:e1c7be3b68824cdc13edcfa3bfbdc18a9bc4c3aff68a02bb185ab6f519190cc6",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "icebreaker_strength",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        target: "own_active_installed_icebreakers",
        condition: {
          kind: "encountered_ice_counter_at_least",
          counterType: "strain",
          minimum: 1,
        },
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r43",
      setId: "maintenance-window",
      collectorNumber: "MW-R43",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
