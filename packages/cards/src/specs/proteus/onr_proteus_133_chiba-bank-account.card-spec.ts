import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(191),
    title: "Chiba Bank Account",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1], [T]: Gain [4]. You may use this ability whenever you pay any cost or penalty.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("pay_and_trash_source_gain_four_credits"),
        actionLabel: "Gain 4 credits",
      },
    ],
    localizations: {
      fr: {
        title: "Compte bancaire de Chiba",
        rulesText:
          "[1], [T]: Gagnez [4]. Vous pouvez utiliser cette capacité chaque fois que vous payez un coût ou une pénalité.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "pay_and_trash_source_gain_four_credits",
            ),
            actionLabel: "Gagner 4 crédits",
          },
        ],
      },
      de: {
        title: "Chiba-Bankkonto",
        rulesText:
          "[1], [T]: Erhalte [4]. Auch beim Bezahlen beliebiger Kosten oder Strafen nutzbar.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "pay_and_trash_source_gain_four_credits",
            ),
            actionLabel: "4 Credits erhalten",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_133_chiba-bank-account",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["hidden"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("pay_and_trash_source_gain_four_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_cost_penalty_support",
        costs: [
          {
            kind: "credit",
            amount: 1,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "runner",
            amount: 4,
            visibility: "hidden_info_barrier",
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
        role: "emergency_payment",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_133_chiba-bank-account",
      setId: "proteus",
      collectorNumber: "P133",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
