import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(652),
    title: "Switchyard",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When a run on this data fort begins, before the first ice approach, you may pay 2 credits to move a rezzed piece of ice you control from another data fort you control to the outermost position of this data fort.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("move_rezzed_other_fort_ice_at_run_start"),
        actionLabel: "Move rezzed ice from another fort",
      },
    ],
    localizations: {
      de: {
        title: "Stellwerk",
        rulesText:
          "Wenn ein Run auf dieses Datenfort beginnt, darfst du vor der ersten ICE-Annäherung 2 Credits bezahlen, um ein eigenes gerezztes ICE von einem anderen eigenen Datenfort an die äußerste Position dieses Datenforts zu verschieben.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "move_rezzed_other_fort_ice_at_run_start",
            ),
            actionLabel: "Gerezztes ICE von einem anderen Fort verschieben",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c23",
        note: "Current set design 30fe945d-b03f-4701-b138-b000ddea4adb",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c23:0818fa8aaf05b4cb54b779ce6a2f73620752d0f7b226fc09f7131b1d52144967",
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
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("move_rezzed_other_fort_ice_at_run_start"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
        timing: "run_start_before_first_approach",
        costs: [{ kind: "credit", amount: 2 }],
        target: "rezzed_ice_on_other_own_fort",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_upgrade_support",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c23",
      setId: "maintenance-window",
      collectorNumber: "MW-C23",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
