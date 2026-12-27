import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(396),
    title: "Top Runners' Conference",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Good. It’s just us, then.”\nA sixth monitor came on.",
    rulesText:
      "Gain [2] at the start of each of your turns.\n\nTrash Top Runners' Conference when you make a run.",
    localizations: {
      fr: {
        title: "Conférence des meilleurs Runners",
        flavorText: "« Bien. On est entre nous. »\nUn sixième écran s’alluma.",
        rulesText:
          "Gagnez [2] au début de chacun de vos tours.\n\nEffacez Conférence des meilleurs Runners lorsque vous effectuez un piratage.",
      },
      de: {
        title: "Toprunner-Konferenz",
        flavorText:
          "„Gut, dann sind wir unter uns.“\nEin sechster Monitor ging an.",
        rulesText:
          "Erhalte zu Beginn jedes deiner Züge [2].\n\nWenn du einen Run durchführst, trashe diese Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_184_top-runners-conference",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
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
    lifecycle: {
      start_of_runner_turn: [
        {
          effects: [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: 2,
              visibility: "public",
            },
          ],
        },
      ],
      on_runner_run_start: [
        {
          effects: [
            {
              kind: "trash_source",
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
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_184_top-runners-conference",
      setId: "originalset-v1",
      collectorNumber: "184",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
