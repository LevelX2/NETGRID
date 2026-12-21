import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(699),
    title: "Atlas",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Overload: At the start of a run on this fort: All other ice protecting this fort has +3 strength for this run.\n→ End the run.\nMaintenance: 1 action + 3 credits: Remove the overload counter.\n\n(Overload: 1 overload counter on this card; no active subroutines.)",
    localizations: {
      fr: {
        title: "Atlas",
        rulesText:
          "Surcharge : au début d’un piratage de ce fort, toutes les autres glaces qui le protègent gagnent +3 en force pour ce piratage.\n→ Mettez fin au piratage.\nMaintenance : 1 action + 3 crédits : retirez le pion Surcharge.\n\n(Surcharge : 1 pion Surcharge sur cette carte ; aucune routine active.)",
      },
      de: {
        title: "Atlas",
        rulesText:
          "Überlastung: Bei Runbeginn auf diesem Fort: Jedes andere ICE an diesem Fort hat für diesen Run +3 Stärke.\n→ Beende den Run.\nWartung: 1 Aktion + 3 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Subroutinen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-58cb4d8e-f626-48d7-8bf7-c373b63e4166:c21712ee8df780f41f9d5f5d7ea0404ea25fe390d8eacff065f3719f9e9064b7",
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
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    maintenance: {
      repair: { actions: 1, credits: 3, timing: "owner_main_outside_run" },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("boost_other_fort_ice_at_run_start"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "boost_other_fort_ice_at_run_start",
        timing: "run_start_before_first_approach",
        costs: [{ kind: "enter_maintenance", amount: 1 }],
        target: "all_other_ice_on_source_fort",
        minimumTargets: 0,
        followFort: true,
        amount: 3,
        duration: "run",
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c39",
      setId: "maintenance-window",
      collectorNumber: "MW-C39",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
