import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const markAndTrash = capabilityKey("mark_installed_program_then_trash_when_tagged");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1302),
    title: "Insidious Software House",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When the Runner installs a program, you may pay [2] to give it a software counter. If Runner is tagged, you may take an action and pay [2] to trash a program with a software counter.",
    capabilityText: [
      { capabilityKey: markAndTrash, actionLabel: "Trash a program with a software counter" },
    ],
    localizations: {
      de: {
        title: "Heimtückisches Softwarehaus",
        rulesText:
          "Wenn der Runner ein Programm installiert, darfst du [2] zahlen, um einen Softwaremarker darauf zu legen. Ist der Runner getaggt, darfst du eine Aktion ausgeben und [2] zahlen, um ein Programm mit einem Softwaremarker zu trashen.",
        capabilityText: [
          { capabilityKey: markAndTrash, actionLabel: "Programm mit Softwaremarker trashen" },
        ],
      },
      fr: {
        title: "Éditeur de logiciels sans scrupules",
        rulesText:
          "Lorsque le Runner installe un programme, vous pouvez payer [2] pour y placer un pion Logiciel. Si le Runner est tagué, vous pouvez dépenser une action et payer [2] pour effacer un programme portant un pion Logiciel.",
        capabilityText: [
          {
            capabilityKey: markAndTrash,
            actionLabel: "Effacer un programme portant un pion Logiciel",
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
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c061--heimtückisches-softwarehaus--insidious-software-house",
        note: "Original-PDF Korp S. 8, Zeile 2, Spalte 1. Softwaremarker liegen auf der konkreten Installation; die Bezahloption zur Platzierung braucht keinen Tag, der spätere Trash dagegen schon.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "virus"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpProgramInstallMarker: {
      capabilityKey: markAndTrash,
      addressability: ["action", "choice", "plan", "debug"],
      kind: "mark_installed_program_then_trash_when_tagged",
      markCredits: 2,
      trashCost: { clicks: 1, credits: 2 },
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c061",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C061",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
