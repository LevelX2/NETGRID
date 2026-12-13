import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1256),
    title: "Material Sample",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose a subsidiary data fort and make a run on it. If the run is successful on the chosen fort and at least 1 piece of ice protecting it has a wear counter at that time, you may add 1 face-up hardware card from your heap to your hand before accessing cards.",
    localizations: {
      de: {
        title: "Materialprobe",
        rulesText:
          "Wähle ein Neben-Datenfort und beginne einen Run auf dieses Fort. Ist der Run auf dem gewählten Fort erfolgreich, darfst du vor den Zugriffen 1 offene Hardwarekarte aus deiner Ablage auf die Hand nehmen, falls zu diesem Zeitpunkt mindestens 1 ICE mit einem Verschleißmarker das gewählte Fort schützt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{ source: "card_text", reference: "mw_r76_material_sample" }],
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("successful_run_return_heap_hardware"),
        addressability: ["plan", "action", "choice", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server", remoteOnly: true },
            successfulRunMustMatchChosenTarget: true,
            successfulRunReturnHeapHardwareIfStrained: true,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "contest_remote" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r76",
      setId: "maintenance-window",
      collectorNumber: "MW-R76",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
