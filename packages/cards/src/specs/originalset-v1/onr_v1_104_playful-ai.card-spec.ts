import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(316),
    title: "Playful AI",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Roll a die.\nOn a 1, 2, or 3, gain that many credits, set aside that many dice to roll again, or choose some combination thereof.\nRepeat until you have rolled all the dice you set aside.",
    localizations: {
      fr: {
        title: "IA joueuse",
        rulesText:
          "Lancez un dé.\nSur un 1, 2 ou 3,\ngagnez autant de crédits,\nmettez autant de dés de côté pour les relancer,\nou répartissez ce nombre entre les deux.\nRépétez jusqu’à avoir lancé\ntous les dés mis de côté.",
      },
      de: {
        title: "Verspielte KI",
        rulesText:
          "Wirf einen Würfel.\nErhalte bei einer 1, 2 oder 3 so viele Credits, lege so viele Würfel für einen weiteren Wurf beiseite oder kombiniere beides.\nWiederhole dies, bis du alle beiseitegelegten Würfel geworfen hast.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_104_playful-ai",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ai", "random"],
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
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    runnerEventLongtail: {
      capabilityKey: capabilityKey("runner_event_longtail_random_dice_loop"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "random_dice_loop",
      dieFaces: 6,
      choiceOn: [1, 2, 3],
      choice: {
        kind: "split_roll_between_credits_and_set_aside_dice",
        mode: "any_nonnegative_integer_split",
        creditRecipient: "runner",
      },
      setAsideDiceResolution: {
        kind: "roll_each",
        recursive: true,
      },
      visibility: "public",
    },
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
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_104_playful-ai",
      setId: "originalset-v1",
      collectorNumber: "104",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
