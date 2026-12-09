import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(717),
    title: "Lena Pays on Time",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, gain 1 credit if you initiated at least 1 run during your last turn.",
    flavorText: "“Send me the report once you’ve had some sleep.” — Lena",
    localizations: {
      de: {
        title: "Lena zahlt pünktlich",
        rulesText:
          "Zu Beginn deines Zugs erhältst du 1 Credit, falls du in deinem letzten Zug mindestens 1 Run begonnen hast.",
        flavorText: "„Schick mir den Bericht, wenn du ausgeschlafen hast.“ — Lena",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d979af28-998a-4eb3-af01-0f33d14161bb:08549b5de5099d09b992668cf7ffaf2fbe5f1c700e7f0e7cea816ef0a2fceedc",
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
    lifecycle: {
      start_of_runner_turn: [
        {
          simultaneousResolution: { kind: "order_independent_between_copies" },
          condition: { kind: "runner_attempted_run_last_turn", minimumRuns: 1 },
          effects: [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "recover_economy" },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r47",
      setId: "maintenance-window",
      collectorNumber: "MW-R47",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
