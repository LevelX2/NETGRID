import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const bypass = capabilityKey("stealth_paid_strength_bound_pass");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1181),
    title: "Camouflage",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Pass the encountered ice if Camouflage has at least its strength.\n\n[2]: +1 strength.\n\nCamouflage can only use stealth bits and may use them as if it is an icebreaker.",
    capabilityText: [
      { capabilityKey: bypass, actionLabel: "Use stealth to pass or boost" },
    ],
    localizations: {
      de: {
        title: "Tarnanstrich",
        rulesText:
          "[1]: Passiere das ICE, dem du begegnest, wenn Tarnanstrich mindestens dessen Stärke hat.\n\n[2]: +1 Stärke.\n\nTarnanstrich nutzt nur Credits aus Tarnquellen, als wäre es ein Icebreaker.",
        capabilityText: [
          {
            capabilityKey: bypass,
            actionLabel: "Mit Tarnung passieren oder verstärken",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r004--tarnanstrich--camouflage",
        note: "RIP-R004, Original-PDF S. 1. Der auf Ressourcen bezogene Icebreaker-Vergleich gilt ausschließlich für Zahlungen, nicht für Bruch, Markierung oder Programmtyp.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["stealth"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    icebreakerCreditSourceRestriction: "stealth",
    runnerUtilityLongtail: {
      capabilityKey: bypass,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "strength_bound_stealth_bypass",
      passCost: 1,
      strengthCost: 2,
      strengthGain: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r004",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R004",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
