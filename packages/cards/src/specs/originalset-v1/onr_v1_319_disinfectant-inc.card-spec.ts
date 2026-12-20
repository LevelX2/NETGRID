import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(531),
    title: "Disinfectant, Inc.",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may pay [1] to avoid receiving a Virus counter. Use this ability only once each turn.",
    localizations: {
      fr: {
        title: "Désinfectant SA",
        rulesText:
          "Vous pouvez payer [1] pour éviter de recevoir un pion Virus. N’utilisez cette capacité qu’une fois par tour.",
      },
      de: {
        title: "Desinfektion AG",
        rulesText:
          "Du darfst [1] zahlen, um einen Virus-Counter zu vermeiden. Verwende diese Fähigkeit nur einmal pro Zug.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_319_disinfectant-inc",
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
      capabilityKey: capabilityKey(
        "corp_utility_counter_prevention_replacement",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "counter_prevention_replacement",
      cost: {
        kind: "credit",
        amount: 1,
      },
      limit: "once_per_turn_per_source",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_asset_control",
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
      printingId: "onr_v1_319_disinfectant-inc",
      setId: "originalset-v1",
      collectorNumber: "319",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
