import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(114),
    title: "Department of Misinformation",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may rez Department of Misinformation when the Runner attempts to expose a card.\n\n[1]: Prevent a card from being exposed.",
    localizations: {
      fr: {
        title: "Service de désinformation",
        rulesText:
          "Vous pouvez rezzer Service de désinformation lorsque le Runner tente d’exposer une carte.\n\n[1] : empêchez qu’une carte soit exposée.",
      },
      de: {
        title: "Desinformationsabteilung",
        rulesText:
          "Du darfst Department of Misinformation rezzen, wenn der Runner versucht, eine Karte aufzudecken.\n\n[1]: Verhindere, dass eine Karte aufgedeckt wird.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_056_department-of-misinformation",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["asset", "node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey("paid_expose_prevention"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "expose_prevention",
      cost: {
        kind: "credit",
        amount: 1,
      },
      timing: "during_expose_attempt",
      mayRezAtWindow: true,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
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
      printingId: "onr_proteus_056_department-of-misinformation",
      setId: "proteus",
      collectorNumber: "P056",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
