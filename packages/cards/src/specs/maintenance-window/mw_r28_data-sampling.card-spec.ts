import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(682),
    title: "Just One More File",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose HQ or R&D and make a run on that data fort. If that run is successful on the chosen data fort, access 1 additional card stored there.",
    flavorText: "The folder had her name on it.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("central_run_with_one_extra_access"),
        actionLabel: "Run on HQ or R&D for one extra access",
      },
    ],
    localizations: {
      fr: {
        title: "Encore un dossier",
        rulesText:
          "Choisissez le HQ ou la R&D et effectuez un piratage contre ce fort de données. S’il réussit contre le fort choisi, accédez à 1 carte supplémentaire stockée dans ce fort.",
        flavorText: "Son nom était sur le dossier.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("central_run_with_one_extra_access"),
            actionLabel: "Pirater le HQ ou la R&D pour un accès supplémentaire",
          },
        ],
      },
      de: {
        title: "Nur noch eine Datei",
        rulesText:
          "Wähle HQ oder F&E und führe einen Run auf dieses Datenfort durch. Wenn dieser Run auf dem gewählten Datenfort erfolgreich ist, greife auf 1 zusätzliche dort gespeicherte Karte zu.",
        flavorText: "Der Ordner trug ihren Namen.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("central_run_with_one_extra_access"),
            actionLabel: "Run auf HQ oder F&E mit einem Zusatzzugriff",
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
          "studio:card:mw-r28:49e90720ee288a2232f0f8a2c688ecf10264a6f9fc730c2ac6d11428110f6ff8",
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
