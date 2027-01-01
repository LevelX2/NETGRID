import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(692),
    title: "Until It Smokes",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on HQ or R&D. If that run is successful on the chosen data fort and, during that run up to the point of success, you overloaded at least 1 of your installed cards using its own normal ability, access 2 additional cards stored there.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("central_run_with_overload_access_bonus"),
        actionLabel: "Run on HQ or R&D with conditional extra access",
      },
    ],
    localizations: {
      fr: {
        title: "Jusqu’à ce que ça fume",
        rulesText:
          "Effectuez un piratage du HQ ou de la R&D. Si ce piratage réussit sur le fort choisi et que, pendant ce piratage et avant ou au moment de sa réussite, vous avez surchargé au moins 1 de vos cartes installées avec sa propre capacité normale, accédez à 2 cartes supplémentaires stockées dans ce fort.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("central_run_with_overload_access_bonus"),
            actionLabel: "Pirater le HQ ou la R&D avec des accès supplémentaires sous condition",
          },
        ],
      },
      de: {
        title: "Bis es raucht",
        rulesText:
          "Beginne einen Run auf HQ oder F&E. Ist er auf dem gewählten Fort erfolgreich und hast du während dieses Runs bis zu seinem Erfolg mindestens 1 eigene installierte Karte durch ihre reguläre Fähigkeit überlastet, greife auf 2 zusätzliche dort gespeicherte Karten zu.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "central_run_with_overload_access_bonus",
            ),
            actionLabel: "Run auf HQ oder F&E mit bedingten Zusatzzugriffen",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-0a8d9abd-9460-45c7-bf05-eb3a328a67d7:64e704b8253346737423d4b3c84fd7b67bf0679569e9b9d0c7d9dd9011070559",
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
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("central_run_with_overload_access_bonus"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server", allowedServers: ["hq", "rd"] },
            successfulRunMustMatchChosenTarget: true,
            conditionalAccessBonus: {
              kind: "runner_overloaded_before_success",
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
    card: [
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "plan_role", role: "contest_remote" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r35",
      setId: "maintenance-window",
      collectorNumber: "MW-R35",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
