import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(709),
    title: "Cross Coupling",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When a run on this fort begins, you may pay 1 credit to swap 2 rezzed pieces of ice you control: 1 protecting this fort and 1 protecting another fort. Each permanently takes the other's position.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("swap_rezzed_ice_at_run_start"),
        actionLabel: "Swap two rezzed ice",
      },
    ],
    localizations: {
      fr: {
        title: "Couplage croisé",
        rulesText:
          "Au début d’un piratage de ce fort, vous pouvez payer 1 crédit pour échanger 2 glaces rezzées que vous contrôlez : 1 qui protège ce fort et 1 qui protège un autre fort. Chacune prend définitivement la position de l’autre.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("swap_rezzed_ice_at_run_start"),
            actionLabel: "Échanger deux glaces rezzées",
          },
        ],
      },
      de: {
        title: "Kreuzkupplung",
        rulesText:
          "Bei Runbeginn auf diesem Fort darfst du 1 Credit bezahlen, um 2 deiner gerezzten ICE zu vertauschen: 1 auf diesem Fort und 1 auf einem anderen. Beide übernehmen dauerhaft die Position des jeweils anderen ICE.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("swap_rezzed_ice_at_run_start"),
            actionLabel: "Zwei gerezzte ICE vertauschen",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-71fa015a-44f6-4061-9d31-d0528679c924:c8d33dd94709ad58b707e13ce7fafedae2d6e5e8aa40f1d7b318b8da5e7dc8e5",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["control_system"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("swap_rezzed_ice_at_run_start"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "swap_rezzed_ice_between_forts_at_run_start",
        timing: "run_start_before_first_approach",
        costs: [{ kind: "credit", amount: 1 }],
        target: "rezzed_ice_pair_on_source_and_other_own_forts",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_upgrade_support" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c48",
      setId: "maintenance-window",
      collectorNumber: "MW-C48",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
