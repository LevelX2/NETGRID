import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(659),
    title: "Iris",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Choose exactly one mode:\n• End the run unless the Runner pays 1 credit.\n• Put Iris into maintenance as a cost. End the run unless the Runner pays 4 credits.\n\nRepair — Only while Iris is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    localizations: {
      de: {
        title: "Iris",
        rulesText:
          "→ Wähle genau einen Modus:\n• Beende den Run, es sei denn, der Runner zahlt 1 Credit.\n• Versetze Iris als Kosten in Wartung. Beende den Run, es sei denn, der Runner zahlt 4 Credits.\n\nReparatur — Nur wenn Iris installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende ihre Wartung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        note: "Current canonical Studio revision 0806d8d5-dbb7-40cf-ab88-ed40e161cf80",
        reference: "card:mw-c12",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c12:bc271f328f3d6c22d6c9e748467efeed60f523b262b8d7e4b3e2618f109f63ae",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["code_gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 4,
      },
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("modal_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "choose_mode",
        modes: [
          {
            id: "normal",
            costs: [],
            subroutine: {
              kind: "end_the_run_unless_runner_pays",
              amount: 1,
            },
          },
          {
            id: "maintenance",
            costs: [
              {
                kind: "enter_maintenance",
                amount: 1,
              },
            ],
            subroutine: {
              kind: "end_the_run_unless_runner_pays",
              amount: 4,
            },
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c12",
      setId: "maintenance-window",
      collectorNumber: "MW-C12",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
