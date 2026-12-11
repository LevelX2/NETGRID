import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(661),
    title: "Ariadne’s Thread",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
        actionLabel: "Find a non-icebreaker program",
      },
    ],
    rulesText:
      "Spend an action and 1 credit and trash Ariadne’s Thread: Search your stack. You may reveal 1 program without the icebreaker subtype from it and add it to your hand. Then shuffle your stack.",
    flavorText: "No hero waited at the other end. Just the right tool.",
    localizations: {
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
            actionLabel: "Programm ohne ICE-Brecher suchen",
          },
        ],
        title: "Ariadnes Faden",
        rulesText:
          "Eine Aktion, 1 Credit, trashe Ariadnes Faden: Durchsuche deinen Stack. Du darfst daraus 1 Programm ohne den Subtyp ICE-Brecher vorzeigen und auf die Hand nehmen. Mische danach deinen Stack.",
        flavorText:
          "Am anderen Ende wartete kein Held. Nur das richtige Werkzeug.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r09:5d52a5517468a3770659ab5e51c441a6feeca4a36a534fb2ea94358e22aedaf6",
        note: "Canonical revision 526eef50-5fa7-4cdd-a55f-f3d6e3337dc0",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 0,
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
        capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 1 },
          { kind: "trash_source", amount: 1 },
        ],
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "non_icebreaker_program",
            optional: true,
            revealToCorp: true,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "strategic_role", role: "enabler" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r09_tool_index",
      setId: "maintenance-window",
      collectorNumber: "MW-R09",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
