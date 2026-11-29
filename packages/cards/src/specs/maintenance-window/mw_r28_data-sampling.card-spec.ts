import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(682),
    title: "Data Sampling",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose HQ or R&D and make a run on that data fort. If that run is successful on the chosen data fort, access 1 additional card stored there.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("central_run_with_one_extra_access"),
        actionLabel: "Run on HQ or R&D for one extra access",
      },
    ],
    localizations: {
      de: {
        title: "Datenstichprobe",
        rulesText:
          "Wähle HQ oder R&D und führe einen Run auf diesen Datenfort durch. Wenn dieser Run auf dem gewählten Datenfort erfolgreich ist, greife auf 1 zusätzliche dort gespeicherte Karte zu.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("central_run_with_one_extra_access"),
            actionLabel: "Run auf HQ oder R&D mit einem Zusatzzugriff",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r28:8a455b7affaa78219507f4108e6a23d2ac0f36f15e39ff6ae0bd7ee456222aae",
        note: "Canonical revision 7b580d91-d031-4881-ba2b-28e2e934c5f3",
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
        capabilityKey: capabilityKey("central_run_with_one_extra_access"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
              allowedServers: ["hq", "rd"],
            },
            successfulRunMustMatchChosenTarget: true,
            accessCount: 2,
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
      printingId: "mw_r28_data_sampling",
      setId: "maintenance-window",
      collectorNumber: "MW-R28",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
