import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1324),
    title: "Magpie",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once per turn, when another installed program you control is trashed, you may store it faceup on this card as a spare part, up to 3 at a time.\nAt the start of your turn, you may install 1 of these programs at no action cost for 3 credits less, to a minimum of 0 credits.\nIf this card ceases to be installed, put its spare parts into your heap.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "store_trashed_program_for_start_turn_install",
        ),
        actionLabel: "Store a trashed program",
      },
    ],
    localizations: {
      fr: {
        title: "Pie",
        rulesText:
          "Une fois par tour, lorsqu’un autre programme installé que vous contrôlez est effacé, vous pouvez le stocker face visible sur cette carte comme pièce de rechange, jusqu’à 3 à la fois.\nAu début de votre tour, vous pouvez installer 1 de ces programmes sans dépenser d’action, en payant 3 crédits de moins (minimum 0).\nSi cette carte quitte le jeu, placez ses pièces de rechange dans votre tas.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("store_trashed_program_for_start_turn_install"),
            actionLabel: "Stocker un programme effacé",
          },
        ],
      },
      de: {
        title: "Elster",
        rulesText:
          "Einmal pro Zug darfst du ein anderes eigenes installiertes Programm beim Trashen offen als Ersatzteil hier ablegen, höchstens 3 gleichzeitig. Zu Beginn deines Zuges darfst du 1 davon ohne Aktion für 3 Credits weniger installieren, mindestens für 0 Credits. Verlässt Elster die Installation, kommen die Teile in deine Ablage.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "store_trashed_program_for_start_turn_install",
            ),
            actionLabel: "Getrashtes Programm ablegen",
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
          "docs/set-design/sets/maintenance-window/cost-curve-draft.md#elster--magpie--programm--installation-7--2-mu",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 7,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerReserveTrade: {
      capabilityKey: capabilityKey(
        "store_trashed_program_for_start_turn_install",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      timing: "after_own_installed_program_trash",
      fromZone: "heap",
      target: ["program"],
      capacity: 3,
      actions: 0,
      resolveAt: "next_owner_turn_start",
      saleCredits: null,
      decline: "keep",
      installDiscount: 3,
      installActions: 0,
      onSourceLeave: "return_to_heap",
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r80",
      setId: "maintenance-window",
      collectorNumber: "MW-R80",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
