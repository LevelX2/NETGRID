import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(515),
    title: "Silver Lining Recovery Protocol",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If any agendas were stolen during Runner's last turn, gain bits equal to three times the number of advancement counters those agendas had.",
    localizations: {
      fr: {
        title: "Protocole de reprise : le bon côté",
        rulesText:
          "Si le Runner a volé des Agendas lors de son dernier tour, gagnez autant de crédits que trois fois le nombre de pions d’avancement qu’ils portaient.",
      },
      de: {
        title: "Silberstreif-Protokoll",
        rulesText:
          "Falls im letzten Zug des Runners Agenden gestohlen wurden, erhalte Credits in Höhe des Dreifachen der Entwicklungsmarker, die auf diesen Agenden lagen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_303_silver-lining-recovery-protocol",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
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
          "corp_utility_gain_credits_from_stolen_agenda_advancement_history",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: { kind: "runner_stole_agenda_last_turn" },
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 3,
            per: { of: "stolen_agenda_advancement_last_runner_turn" },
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
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "plan_role",
        role: "recover_economy",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_303_silver-lining-recovery-protocol",
      setId: "originalset-v1",
      collectorNumber: "303",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
