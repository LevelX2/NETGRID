import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(201),
    title: "Liberated Savings Account",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[7], [T]: Gain [11]. You may use this ability whenever you pay any cost or penalty.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "pay_and_trash_source_gain_eleven_credits",
        ),
        actionLabel: "Gain 11 credits",
      },
    ],
    localizations: {
      fr: {
        title: "Épargne libérée",
        rulesText:
          "[7], [T]: Gagnez [11]. Vous pouvez utiliser cette capacité chaque fois que vous payez un coût ou une pénalité.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "pay_and_trash_source_gain_eleven_credits",
            ),
            actionLabel: "Gagner 11 crédits",
          },
        ],
      },
      de: {
        title: "Befreites Sparkonto",
        rulesText:
          "[7], [T]: Erhalte [11]. Auch beim Bezahlen beliebiger Kosten oder Strafen nutzbar.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "pay_and_trash_source_gain_eleven_credits",
            ),
            actionLabel: "11 Credits erhalten",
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
        reference: "onr_proteus_143_liberated-savings-account",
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
        capabilityKey: capabilityKey(
          "pay_and_trash_source_gain_eleven_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_cost_penalty_support",
        costs: [
          {
            kind: "credit",
            amount: 7,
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
            amount: 11,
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
        role: "recover_economy",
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
      printingId: "onr_proteus_143_liberated-savings-account",
      setId: "proteus",
      collectorNumber: "P143",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
