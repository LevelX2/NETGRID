import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1228),
    title: "Oskar Lehn, Parts Expert",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The first time you install a program or a piece of hardware from your heap or one of your face-up spare-parts areas during your turn, you may draw 1 card.",
    localizations: {
      fr: {
        title: "Oskar Lehn, expert en pièces détachées",
        rulesText:
          "La première fois pendant votre tour que vous installez un programme ou un matériel depuis votre tas ou l’une de vos zones de pièces de rechange dont les cartes sont face visible, vous pouvez piocher 1 carte.",
      },
      de: {
        title: "Oskar Lehn, Teilekundler",
        rulesText:
          "Wenn du während deines Zuges erstmals ein Programm oder eine Hardware aus deiner Ablage oder von einer deiner offenen Ersatzteilablagen installierst, darfst du 1 Karte ziehen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-fbcb6dff-8542-4ef3-94f0-ab7302d00e56:0451c386ba0b73a7b2842ae19ecbe9874cc448d07a9efa41b9882f685e4d8e0c",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["connection"],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerInstallationReward: {
      capabilityKey: capabilityKey("first_reinstallation_optional_draw"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      availability: "runner_installed",
      trigger: "first_own_program_or_hardware_from_heap_or_spare_parts",
      optional: true,
      effect: { kind: "draw_cards", amount: 1 },
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r64",
      setId: "maintenance-window",
      collectorNumber: "MW-R64",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
