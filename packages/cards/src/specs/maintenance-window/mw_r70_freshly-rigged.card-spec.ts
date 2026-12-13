import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1240),
    title: "Freshly Rigged",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play this card only if you have installed at least 1 program or hardware card from your heap or one of your face-up spare-parts areas this turn.\nChoose HQ or R&D and make a run on that data fort.\nIf that run is successful on the chosen data fort, access 2 additional cards stored there.",
    localizations: {
      de: {
        title: "Frisch zusammengesteckt",
        rulesText:
          "Spiele diese Karte nur, wenn du in diesem Zug mindestens 1 Programm oder 1 Hardwarekarte aus deiner Ablage oder von einer deiner offenen Ersatzteilablagen installiert hast.\nWähle HQ oder F&E und beginne einen Run auf dieses Fort.\nIst dieser Run auf dem gewählten Fort erfolgreich, greife auf 2 zusätzliche dort gespeicherte Karten zu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e749e390-0280-4e50-96af-5dfccb94ca9f:23b46710ced16c7f936db50ba176e749e82af1fa2e0476c436bda616a2e588e2",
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
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("reinstallation_central_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_reinstalled_card_this_turn",
        },
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
              allowedServers: ["hq", "rd"],
            },
            successfulRunMustMatchChosenTarget: true,
            accessCount: 3,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      {
        kind: "plan_role",
        role: "contest_remote",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r70",
      setId: "maintenance-window",
      collectorNumber: "MW-R70",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
