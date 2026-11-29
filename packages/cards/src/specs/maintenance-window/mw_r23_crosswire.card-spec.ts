import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(680),
    title: "Crosswire",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run. During that run, each piece of ice you encounter has −1 strength for the duration of that encounter.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("run_with_encounter_strength_reduction"),
        actionLabel: "Run with an encounter strength reduction",
      },
    ],
    localizations: {
      de: {
        title: "Querverdrahtung",
        rulesText:
          "Führe einen Run durch. Während dieses Runs hat jedes ICE, dem du begegnest, für die Dauer der jeweiligen Begegnung −1 Stärke.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "run_with_encounter_strength_reduction",
            ),
            actionLabel: "Run mit ICE-Stärkereduktion",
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
          "studio:card:mw-r23:38b0858b11d2adc7e01248c26f7111f525966a25c40c998c1ebc2195a86632dd",
        note: "Canonical revision 6f6606a3-76b5-439e-b157-656ee01b9b37",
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
      playCost: {
        kind: "fixed",
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("run_with_encounter_strength_reduction"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
            },
            encounterIceStrengthDelta: -1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      {
        kind: "plan_role",
        role: "contest_remote",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r23_crosswire",
      setId: "maintenance-window",
      collectorNumber: "MW-R23",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
