import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(653),
    title: "Module Swap",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose a face-up installed program you control and a program in your hand that you can legally install and pay for after returning the installed program to your hand.\n\nAs an additional play cost, return the chosen installed program to your hand. Install the chosen program from your hand without spending an additional action, paying its normal installation costs.",
    localizations: {
      fr: {
        title: "Échange de modules",
        rulesText:
          "Choisissez un programme installé face visible que vous contrôlez, puis un programme de votre main que vous pourrez légalement installer et payer après avoir repris le premier en main.\n\nComme coût de jeu supplémentaire, reprenez le programme installé choisi en main. Installez le programme choisi de votre main sans dépenser d’action supplémentaire, en payant ses coûts d’installation normaux.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("return_program_and_install_grip_program"),
            actionLabel: "Échanger un programme installé contre un programme de la main",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "return_program_and_install_grip_program",
            ),
            actionLabel:
              "Installiertes Programm gegen Handprogramm austauschen",
          },
        ],
        title: "Modulwechsel",
        rulesText:
          "Wähle ein eigenes offen installiertes Programm und ein Programm aus deiner Hand, das du nach Rücknahme des installierten Programms legal installieren und bezahlen kannst.\n\nAls zusätzliche Spielkosten nimm das gewählte installierte Programm auf die Hand. Installiere das gewählte Handprogramm ohne zusätzliche Aktion und bezahle seine normalen Installationskosten.",
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey("return_program_and_install_grip_program"),
        actionLabel: "Swap an installed program for a program from hand",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r29:5c9a64ca650610cab14938355c18912ad9cebb6155b02764a4e2fea3c71f07ab",
        note: "Canonical revision c990c5b4-1e5c-412f-8605-565501fde6dc. Bind both programs before costs; returning is not repair.",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    runnerEventTargetedEffect: {
      capabilityKey: capabilityKey("return_program_and_install_grip_program"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "return_installed_program_then_install_grip_program",
      timing: "owner_main_outside_run",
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
      printingId: "mw_r29_module_swap",
      setId: "maintenance-window",
      collectorNumber: "MW-R29",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
