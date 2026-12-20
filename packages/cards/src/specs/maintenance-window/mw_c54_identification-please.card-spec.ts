import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(725),
    title: "Identification, Please",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After each successful run on this data fort, before the first access, the Runner must either pay 2 credits or take 1 tag.",
    flavorText: "“You can go. The print stays.”",
    localizations: {
      fr: {
        title: "Vos papiers, s’il vous plaît",
        rulesText:
          "Après chaque piratage réussi de ce fort de données, avant le premier accès, le Runner doit payer 2 crédits ou prendre 1 tag.",
        flavorText: "« Vous pouvez partir. L’empreinte reste. »",
      },
      de: {
        title: "Bitte ausweisen",
        rulesText:
          "Nach jedem erfolgreichen Run auf dieses Datenfort, vor dem ersten Zugriff, muss der Runner entweder 2 Credits bezahlen oder 1 Tag nehmen.",
        flavorText: "„Sie können gehen. Der Abdruck bleibt.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-c0f7e5f8-7c7d-44e1-8dc1-156d90e4fd35:5ad12b71ca51d9eab0be7e910e3ca4909b73d5a94eef31e8406995a15b92654c",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["access_control"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey("successful_run_pay_or_take_tags"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_pay_or_take_tags",
        timing: "after_successful_run_before_first_access",
        creditCost: 2,
        tags: 1,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c54",
      setId: "maintenance-window",
      collectorNumber: "MW-C54",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
