import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(176),
    title: "Prearranged Drop",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "The next time you access an agenda this turn, gain [6].",
    localizations: {
      fr: {
        title: "Dépôt convenu",
        rulesText:
          "La prochaine fois que vous accédez à un Agenda ce tour-ci, gagnez [6].",
      },
      de: {
        title: "Vereinbarte Übergabe",
        rulesText:
          "Wenn du in diesem Zug das nächste Mal auf eine Agenda zugreifst, erhalte 6 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_118_prearranged-drop",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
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
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_mark_next_agenda_access_credit_gain",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "mark_next_agenda_access_credit_gain",
            amount: 6,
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
        role: "same_turn_agenda_access_payoff",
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
      {
        kind: "risk_interpretation",
        risk: "same_turn_agenda_access_whiff",
        severity: "high",
        rationale:
          "The six-credit payout expires unless an agenda is accessed in the same turn.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_118_prearranged-drop",
      setId: "proteus",
      collectorNumber: "P118",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
