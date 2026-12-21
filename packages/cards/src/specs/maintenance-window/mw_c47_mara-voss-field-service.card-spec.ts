import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(708),
    title: "Mara Voss, Field Service",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Repair: 1 action + 2 credits: Remove all wear counters from 1 or 2 different installed ICE you control, each with at least 1 wear counter. The ICE may be on different forts.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("repair_ice_strain"),
        actionLabel: "Repair ice",
      },
    ],
    localizations: {
      fr: {
        title: "Mara Voss, technicienne de terrain",
        rulesText:
          "Réparation : 1 action + 2 crédits : retirez tous les marqueurs de tension de 1 ou 2 glaces différentes installées que vous contrôlez et qui portent chacune au moins 1 marqueur de tension. Ces glaces peuvent protéger des forts différents.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("repair_ice_strain"),
            actionLabel: "Réparer une glace",
          },
        ],
      },
      de: {
        title: "Mara Voss, Außendienst",
        rulesText:
          "Reparatur: 1 Aktion + 2 Credits: Entferne alle Verschleißmarker von 1 oder 2 verschiedenen eigenen installierten ICE mit jeweils mindestens 1 Verschleißmarker. Die ICE dürfen auf unterschiedlichen Forts liegen.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("repair_ice_strain"),
            actionLabel: "ICE reparieren",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-dd7818a7-6738-4f39-860a-2bd63ed8bc7e:332e76ed669d5f9d96e78ebde28d5a6f3c4c95863dfd3f86ac3a8789466031fb",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/ice-strain.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("repair_ice_strain"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 2 },
        ],
        effects: [
          {
            kind: "remove_all_counters_from_own_ice",
            maxTargets: 2,
            counterType: "strain",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c47",
      setId: "maintenance-window",
      collectorNumber: "MW-C47",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
