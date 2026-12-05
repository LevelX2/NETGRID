import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(695),
    title: "Thanks for Stopping By",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if the Runner initiated at least 1 run during their last turn and currently has at least 2 credits.\nThe Runner loses 2 credits. Gain 2 credits.",
    localizations: {
      de: {
        title: "Danke für Ihren Besuch",
        rulesText:
          "Nur spielbar, wenn der Runner in seinem letzten Zug mindestens 1 Run begonnen hat und mindestens 2 Credits besitzt.\nDer Runner verliert 2 Credits.\nDu erhältst 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-edaaa79f-8677-4c24-838e-6a2df54bdde7:61d840c6466329d924fef01ad747534cd71f777605b7b20b4c36237ec81255d1",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_lose_credits_gain_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "all_of",
          conditions: [
            { kind: "runner_attempted_run_last_turn", minimumRuns: 1 },
            { kind: "credit_pool_at_least", side: "runner", amount: 2 },
          ],
        },
        effects: [
          {
            kind: "lose_credits",
            recipient: "runner",
            amount: 2,
            visibility: "public",
          },
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c36",
      setId: "maintenance-window",
      collectorNumber: "MW-C36",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
