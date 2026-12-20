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
    flavorText: "Two wires crossed. The whole corridor suddenly sounded tired.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("run_with_encounter_strength_reduction"),
        actionLabel: "Run with an encounter strength reduction",
      },
    ],
    localizations: {
      fr: {
        title: "Fils croisés",
        rulesText:
          "Effectuez un piratage. Pendant celui-ci, chaque glace que vous rencontrez a −1 en force pour la durée de sa rencontre.",
        flavorText: "Deux fils se sont croisés. Tout le couloir a soudain semblé fatigué.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("run_with_encounter_strength_reduction"),
            actionLabel: "Pirater en réduisant la force de chaque glace rencontrée",
          },
        ],
      },
      de: {
        title: "Querverdrahtung",
        rulesText:
          "Führe einen Run durch. Während dieses Runs hat jedes ICE, dem du begegnest, für die Dauer der jeweiligen Begegnung −1 Stärke.",
        flavorText: "Zwei Drähte kreuzten sich. Der ganze Korridor klang plötzlich müde.",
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
          "studio:card:mw-r23:e2d04a3a9f9b54ed781a9d55499454d7ad2a03c46d1b125d61f9a5c0d23478a4",
        note: "Canonical revision 6f6606a3-76b5-439e-b157-656ee01b9b37",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sabotage"],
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
