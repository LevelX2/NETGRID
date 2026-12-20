import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(716),
    title: "Kestrel M-2",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+2 MU.\n1 action: Choose 1 face-up installed program you control and 1 other program in your hand that you can legally install and pay for after returning the installed program to your hand. Return the first program to your hand and install the second. Pay its normal installation costs; the installation costs no additional action.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("swap_program"),
        actionLabel: "Swap a program",
      },
    ],
    localizations: {
      fr: {
        title: "Kestrel M-2",
        rulesText:
          "+2 MU.\n1 action : choisissez 1 programme installé face visible que vous contrôlez, et 1 autre programme dans votre main que vous pourrez légalement installer et payer après avoir repris le programme installé. Reprenez le premier dans votre main et installez le second. Payez ses coûts d’installation normaux ; cette installation ne coûte pas d’action supplémentaire.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("swap_program"),
            actionLabel: "Échanger un programme",
          },
        ],
      },
      de: {
        title: "Kestrel M-2",
        rulesText:
          "+2 MU.\n1 Aktion: Wähle 1 eigenes offen installiertes Programm und 1 anderes Programm aus deiner Hand, das du nach der Rücknahme zulässig installieren und bezahlen kannst. Nimm das erste Programm auf die Hand und installiere das zweite. Bezahle die normalen Installationskosten; die Installation kostet keine weitere Aktion.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("swap_program"),
            actionLabel: "Programm austauschen",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-817b9046-bef8-4cb3-8203-720ecd84508f:1f13660888de6eabdac0cc1ff41f47b3189e2591b8b4aeb926a1aef2a5eca3a2",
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
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
      memoryLimitBonus: 2,
    },
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    runnerProgramSwap: {
      capabilityKey: capabilityKey("swap_program"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "return_installed_program_then_install_grip_program",
      timing: "owner_main_outside_run",
      cost: { actions: 1, credits: 0 },
      additionalCost: "return_installed_program_to_grip",
      installCost: "normal",
      additionalActions: 0,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "strategic_role", role: "support_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r46",
      setId: "maintenance-window",
      collectorNumber: "MW-R46",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
