import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(374),
    title: "Field Reporter for Ice and Data",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the end of each of your turns, gain [1] for each piece of ice the Corp rezzed during that turn.",
    localizations: {
      fr: {
        title: "Reporter de terrain, glaces et données",
        rulesText:
          "À la fin de chacun de vos tours, gagnez [1] pour chaque glace que la Corpo a rezzée pendant ce tour.",
      },
      de: {
        title: "Ice-and-Data-Reporter",
        rulesText:
          "Erhalte am Ende jedes deiner Züge [1] pro ICE, das die Korp in diesem Zug gerezzt hat.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_162_field-reporter-for-ice-and-data",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["position"],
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
      end_of_runner_turn: [
        {
          capabilityKey: capabilityKey(
            "runner_utility_longtail_field_reporter_end_turn_rezzed_ice_payout",
          ),
          addressability: ["plan", "action", "quote", "debug"],
          mandatory: true,
          effects: [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: 1,
              per: { of: "corp_ice_rezzed_this_turn" },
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
        role: "build_rig",
      },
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
      printingId: "onr_v1_162_field-reporter-for-ice-and-data",
      setId: "originalset-v1",
      collectorNumber: "162",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
