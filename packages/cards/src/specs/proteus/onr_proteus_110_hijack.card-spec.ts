import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(168),
    title: "Hijack",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install a program or a piece of hardware. Gain [3], which you may use only to pay for its installation cost. Return to the bank any of the [3] you did not spend.",
    localizations: {
      fr: {
        title: "Détournement",
        rulesText:
          "Installez un programme ou un matériel. Gagnez [3] que vous ne pouvez utiliser que pour payer son coût d’installation. Rendez à la banque ce que vous n’avez pas dépensé de ces [3].",
      },
      de: {
        title: "Gekapert",
        rulesText:
          "Installiere ein Programm oder eine Hardware. Erhalte dafür 3 Credits nur für die Installationskosten. Gib den Rest an die Bank zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_110_hijack",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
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
    runnerEventLongtail: {
      capabilityKey: capabilityKey(
        "install_grip_program_or_hardware_with_temp_credits",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "grip_install_program_or_hardware_with_temporary_credits",
      temporaryCredits: 3,
      allowedTypes: ["program", "hardware"],
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "target_preference",
        purpose: "install_best_legal_target",
        preferences: [
          "program_repairs_missing_coverage",
          "program_affordable_after_install",
          "high_install_cost_or_memory",
          "central_or_remote_plan_enabler",
        ],
        avoid: ["unaffordable_after_install"],
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_110_hijack",
      setId: "proteus",
      collectorNumber: "P110",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
