import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(330),
    title: "Weather-to-Finance Pipe",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on HQ. If run is successful, do not access cards from HQ; instead, the Corp loses [4].",
    localizations: {
      fr: {
        title: "Passerelle météo-finance",
        rulesText:
          "Effectuez un piratage sur le HQ. S’il réussit, n’accédez à aucune carte du HQ. À la place, la Corpo perd [4].",
      },
      de: {
        title: "Wetterdaten im Finanzkanal",
        rulesText:
          "Führe einen Run auf HQ durch.\nGreife bei einem erfolgreichen Run nicht auf Karten von HQ zu; stattdessen verliert die Korp 4 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_118_weather-to-finance-pipe",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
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
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_make_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "central_server",
              server: "hq",
            },
            successfulRunAccessReplacement: "corp_lose_credits",
            successfulRunCreditLoss: 4,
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
        role: "pressure_hq",
      },
      {
        kind: "plan_role",
        role: "hq_credit_denial",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_118_weather-to-finance-pipe",
      setId: "originalset-v1",
      collectorNumber: "118",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
