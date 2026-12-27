import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(315),
    title: "Organ Donor",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Trash up to five cards from your hand.\nGain [2] for each card trashed in this way.",
    flavorText:
      "“The first kidney paid for the deck.\nThe second paid for the warranty.”",
    localizations: {
      fr: {
        title: "Donneur d’organes",
        rulesText:
          "Effacez jusqu’à cinq cartes de votre main.\nGagnez [2] pour chaque carte ainsi effacée.",
        flavorText:
          "« Le premier rein a payé le deck.\nLe second, la garantie. »",
      },
      de: {
        title: "Organspender",
        rulesText:
          "Trashe bis zu fünf Karten aus deiner Hand.\nErhalte 2 Credits für jede auf diese Weise getrashte Karte.",
        flavorText:
          "„Mit der ersten Niere hab ich das Deck bezahlt.\nMit der zweiten die Garantie.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_103_organ-donor",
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
          "abilities_on_play_trash_cards_from_grip_for_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "trash_cards_from_grip_for_credits",
            target: "chosen_runner_grip_cards",
            max: 5,
            gainPerTrashed: 2,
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
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_trash_cards_from_grip_for_credits",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "convert_expendable_grip_cards_to_credits",
            preferences: ["lowest_near_term_value"],
            avoid: ["next_turn_required_card"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_103_organ-donor",
      setId: "originalset-v1",
      collectorNumber: "103",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
