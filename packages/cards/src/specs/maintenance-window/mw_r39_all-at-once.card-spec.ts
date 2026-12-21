import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(701),
    title: "Panorama 2.0",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Overload: 1 action: Choose HQ or R&D and make a run on that data fort. If that run is successful on the chosen data fort, access 2 additional cards stored there.\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("overload_central_run_with_extra_access"),
        actionLabel: "Overload: Run on HQ or R&D for two extra accesses",
      },
    ],
    localizations: {
      fr: {
        title: "Panorama 2.0",
        rulesText:
          "Surcharge : 1 action : choisissez le HQ ou la R&D et effectuez un piratage de ce fort de données. Si ce piratage réussit sur le fort choisi, accédez à 2 cartes supplémentaires stockées dans ce fort.\nMaintenance : 1 action + 2 crédits : retirez le pion Surcharge.\n\n(Surcharge : 1 pion Surcharge sur cette carte ; aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("overload_central_run_with_extra_access"),
            actionLabel: "Surcharge : pirater le HQ ou la R&D pour deux accès supplémentaires",
          },
        ],
      },
      de: {
        title: "Panorama 2.0",
        rulesText:
          "Überlastung: 1 Aktion: Wähle HQ oder F&E und beginne einen Run auf diesem Fort. Ist dieser Run auf dem gewählten Fort erfolgreich, greife auf 2 zusätzliche dort gespeicherte Karten zu.\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "overload_central_run_with_extra_access",
            ),
            actionLabel:
              "Überlastung: Run auf HQ oder F&E mit zwei Zusatzzugriffen",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-2343bb63-4081-4d96-afd2-78e9e59d9703:78a41bae8d2d4629695a68776a3bc5a629d47f5a4ea55da9dd08e6037bcfa2b2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 4,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("overload_central_run_with_extra_access"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "enter_maintenance", amount: 1 },
        ],
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server", allowedServers: ["hq", "rd"] },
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
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "plan_role", role: "contest_remote" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r39",
      setId: "maintenance-window",
      collectorNumber: "MW-R39",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
