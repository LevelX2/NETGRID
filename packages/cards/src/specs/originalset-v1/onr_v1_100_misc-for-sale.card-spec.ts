import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(312),
    title: "misc.for-sale",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "Keyboard sold. Yes/no questions only, please.",
    rulesText:
      "Trash any number of your installed cards.\nGain [3] for each card trashed in this way.",
    localizations: {
      fr: {
        title: "divers.à-vendre",
        flavorText: "Clavier vendu. Questions par oui ou non uniquement.",
        rulesText:
          "Effacez autant de vos cartes installées que vous le souhaitez.\nGagnez [3] pour chaque carte ainsi effacée.",
      },
      de: {
        title: "Diverses zu verkaufen",
        flavorText: "Tastatur verkauft. Bitte nur noch Ja/Nein-Fragen.",
        rulesText:
          "Trashe beliebig viele deiner installierten Karten.\nErhalte 3 Credits für jede auf diese Weise getrashte Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_100_misc-for-sale",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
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
          "abilities_on_play_trash_own_installed_cards_for_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "trash_own_installed_cards_for_credits",
            target: "chosen_installed_runner_cards",
            min: 0,
            max: "any",
            gainPerTrashed: 3,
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
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_trash_own_installed_cards_for_credits",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "convert_expendable_installed_cards_to_credits",
            preferences: [
              "redundant_or_spent_installed_card",
              "lowest_near_term_value",
            ],
            avoid: ["critical_rig_or_survival_card", "next_turn_required_card"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_100_misc-for-sale",
      setId: "originalset-v1",
      collectorNumber: "100",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
