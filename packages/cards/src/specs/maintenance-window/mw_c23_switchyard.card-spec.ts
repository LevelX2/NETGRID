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
      "When a run on this fort begins, you may pay 2 credits to move a rezzed piece of ice you control from another fort to this fort's outermost position.\n\nRez a region when installed; install only if you can pay the rez cost. One region per fort; trash older regions.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("move_rezzed_other_fort_ice_at_run_start"),
        actionLabel: "Move rezzed ice from another fort",
      },
    ],
    localizations: {
      fr: {
        title: "Poste d’aiguillage",
        rulesText:
          "Au début d’un piratage contre ce fort, vous pouvez payer 2 crédits pour déplacer, depuis un autre fort, une glace rezzée que vous contrôlez à la position la plus externe de ce fort.\n\nRezzez une Région à l’installation ; ne l’installez que si vous pouvez payer son rez. Une seule Région par fort ; effacez les plus anciennes.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("move_rezzed_other_fort_ice_at_run_start"),
            actionLabel: "Déplacer une glace rezzée depuis un autre fort",
          },
        ],
      },
      de: {
        title: "Stellwerk",
        rulesText:
          "Wenn ein Run auf dieses Fort beginnt, darfst du für 2 Credits ein eigenes gerezztes ICE von einem anderen Fort an die äußerste Position dieses Forts verschieben.\n\nRezze eine Region bei Installation; nur installieren, wenn du den Rez bezahlen kannst. Nur eine Region pro Fort; ältere Regionen trashen.",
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
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/switchyard.md",
        note: "User editorial correction: ordinary credits, concise DE/EN text and fixed standard frame.",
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
        rezCost: 1,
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
