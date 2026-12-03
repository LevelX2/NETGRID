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
      "When a run on this data fort begins, before the first ice approach, you may pay 2 unrestricted credits to move 1 rezzed piece of ice you control from another data fort you control to the outermost position of this fort.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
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
          "Wenn ein Run auf dieses Datenfort beginnt, darfst du vor der ersten ICE-Annäherung 2 allgemein verfügbare Credits bezahlen, um 1 eigenes gerezztes ICE von einem anderen eigenen Datenfort an die äußerste Position dieses Forts zu verschieben.\n\nRezze eine Region, wenn du sie installierst. Installiere eine Region nur, wenn du ihre Rezkosten bezahlen kannst. In jedem Datenfort darf nur eine Region installiert sein. Trashe ältere Regionen.",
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
        note: "Current set design 6830b2a1-221d-4c7b-8d7e-50d99092c0bb",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c23:2c10a5e54e0bbc1b06554b99742daeaf626c6e2a0c73e13e4679cb3a14b0fb11",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["region"],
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
