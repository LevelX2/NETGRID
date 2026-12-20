import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(548),
    title: "Rescheduler",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Note the number of cards stored in HQ. Shuffle those cards into R&D, and then draw that many cards.",
    localizations: {
      fr: {
        title: "Replanificateur",
        rulesText:
          "A: Notez le nombre de cartes dans le HQ. Mélangez ces cartes dans la R&D, puis piochez le même nombre de cartes.",
      },
      de: {
        title: "Terminplaner",
        rulesText:
          "A: Merke dir die Anzahl der in HQ gelagerten Karten. Mische diese Karten in F&E und ziehe anschließend ebenso viele Karten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_336_rescheduler",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_shuffle_hq_into_rd_then_draw_same_count",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "shuffle_hq_into_rd_then_draw_same_count",
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "corp_hand_refresh",
      },
      {
        kind: "tactic_interpretation",
        signal: "draw.card",
        use: "draw.card",
      },
      {
        kind: "risk_interpretation",
        risk: "random_hand_reset",
        severity: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_336_rescheduler",
      setId: "originalset-v1",
      collectorNumber: "336",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
