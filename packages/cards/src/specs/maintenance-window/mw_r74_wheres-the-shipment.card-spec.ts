import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1248),
    title: "Where’s the Shipment?",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose a fort and optionally 1 face-up spare part on a Corp card installed there. Run that fort. The chosen part cannot be installed during this run. On success at the chosen fort, before access, gain 2 credits even if you chose no part. Then put the chosen part into Archives face up if it is still on the same card there.",
    localizations: {
      de: {
        title: "Wo ist die Lieferung?",
        rulesText:
          "Wähle ein Fort und optional 1 offenes Ersatzteil auf einer dort installierten Korp-Karte. Starte dort einen Run. Das gewählte Teil darf in diesem Run nicht installiert werden. Bei Erfolg am gewählten Fort vor dem Zugriff: Erhalte 2 Credits, auch ohne Teil. Liegt das gewählte Teil dort noch auf derselben Karte, lege es dann offen ins Archiv.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-bad03f69-9681-4f8d-8b1f-52d3ca720d3a:13617be9c64583ed453520ad4907585ad906cfc0c559ea1db3a7f79bab8a2199",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sabotage"],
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
        capabilityKey: capabilityKey("successful_run_spare_part_return"),
        addressability: ["plan", "action", "choice", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            successfulRunMustMatchChosenTarget: true,
            successfulRunBeforeAccessCreditGain: 2,
            lockSparePartOnRun: true,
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
      printingId: "maintenance_window_mw-r74",
      setId: "maintenance-window",
      collectorNumber: "MW-R74",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
