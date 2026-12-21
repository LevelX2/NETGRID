import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1316),
    title: "Jormungand",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, you may move Jormungand to the outermost position of another data fort. You may move the ICE immediately inside it to the position immediately inside Jormungand. Place 2 wear counters on Jormungand for each ICE moved, including Jormungand.\n→ End the run.\n→ End the run.\n→ End the run.\nRepair: 1 action + 3 credits: Remove all wear counters from Jormungand.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("repair_own_strain"),
        actionLabel: "Jormungand: Repair all wear",
      },
    ],
    localizations: {
      fr: {
        title: "Jormungand",
        rulesText:
          "Au début de votre tour, vous pouvez déplacer « Jormungand » en position la plus externe d’un autre fort. Vous pouvez aussi déplacer la glace qui le suivait immédiatement pour la placer juste derrière lui. Placez sur « Jormungand » 2 marqueurs de tension par glace déplacée, lui compris.\n→ Mettez fin au piratage.\n→ Mettez fin au piratage.\n→ Mettez fin au piratage.\nRéparation : 1 action + 3 crédits : Retirez tous les marqueurs de tension de « Jormungand ».",
        capabilityText: [
          {
            capabilityKey: capabilityKey("repair_own_strain"),
            actionLabel: "Jormungand : retirer tous les marqueurs de tension",
          },
        ],
      },
      de: {
        title: "Jormungand",
        capabilityText: [
          {
            capabilityKey: capabilityKey("repair_own_strain"),
            actionLabel: "Jormungand: Allen Verschleiß reparieren",
          },
        ],
        rulesText:
          "Zu Beginn deines Zuges darfst du Jormungand ganz nach außen an ein anderes Fort verschieben. Du darfst das unmittelbar dahinter installierte ICE mitnehmen und unmittelbar hinter Jormungand installieren. Lege für jedes bewegte ICE einschließlich Jormungand 2 Verschleißmarker auf Jormungand.\n→ Beende den Run.\n→ Beende den Run.\n→ Beende den Run.\nReparatur: 1 Aktion und 3 Credits: Entferne alle Verschleißmarker von Jormungand.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "docs/set-design/sets/maintenance-window/cost-curve-draft.md#jormungand--mauer--rez-15--stärke-10",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 15,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 10 },
    },
    corpStartIceConvoy: {
      kind: "move_outermost_with_optional_inner_neighbor",
      strainPerMovedIce: 2,
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_the_run_1"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run_2"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run_3"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey("repair_own_strain"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 3 },
        ],
        effects: [
          {
            kind: "remove_all_counters_from_source_ice",
            counterType: "strain",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c78",
      setId: "maintenance-window",
      collectorNumber: "MW-C78",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
