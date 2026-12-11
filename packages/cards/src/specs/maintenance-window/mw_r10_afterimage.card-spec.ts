import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(662),
    title: "Afterimage",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("recover_faceup_heap_program"),
        actionLabel: "Recover a face-up program from the heap",
      },
    ],
    rulesText:
      "Spend an action and 1 credit and remove Afterimage from the game: Add 1 face-up program of your choice from your heap to your hand.",
    flavorText: "One last trace remained in the glass after the light went out.",
    localizations: {
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey("recover_faceup_heap_program"),
            actionLabel: "Offenes Programm aus der Ablage zurückholen",
          },
        ],
        title: "Nachbild",
        rulesText:
          "Eine Aktion, 1 Credit, entferne Nachbild aus dem Spiel: Nimm 1 offenliegendes Programm deiner Wahl aus deiner Ablage auf die Hand.",
        flavorText: "Ein letzter Rest blieb im Glas, als das Licht schon aus war.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r10:859ae04b60b964ba21d7c81940d90935086db8537d8efa686cd202e2bca9ffaa",
        note: "Canonical revision 66df1957-c358-4fe7-9063-83d7336abd94",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("recover_faceup_heap_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 1 },
          { kind: "remove_source", amount: 1 },
        ],
        effects: [
          {
            kind: "search_trash_to_grip",
            filter: "faceup_program",
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r10_afterimage",
      setId: "maintenance-window",
      collectorNumber: "MW-R10",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
