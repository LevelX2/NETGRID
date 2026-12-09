import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(728),
    title: "Incident Log",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain 3 credits.\nIf the Runner initiated at least 1 run during their last turn, you may then initiate Trace 3. If that trace is successful, give the Runner 1 tag.",
    localizations: {
      de: {
        title: "Einsatzprotokoll",
        rulesText:
          "Erhalte 3 Credits.\nFalls der Runner in seinem letzten Zug mindestens 1 Run begonnen hat, darfst du anschließend Trace 3 durchführen. Falls dieser Trace erfolgreich ist, erhält der Runner 1 Tag.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-c3f15bed-caa2-4104-b244-2b8c62bf5aea:2244db5fbcdba867a69062479c4d56a09edce7d312f32e7f67f3ab513ad1f7ed",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_gain_credits_trace"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 3,
            visibility: "public",
          },
          {
            kind: "trace",
            traceLimit: 3,
            optional: true,
            condition: {
              kind: "runner_attempted_run_last_turn",
              minimumRuns: 1,
            },
            onSuccess: [
              {
                kind: "add_tags",
                recipient: "runner",
                amount: 1,
                visibility: "public",
              },
            ],
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c57",
      setId: "maintenance-window",
      collectorNumber: "MW-C57",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
