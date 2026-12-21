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
      "[1]: Pass the encountered ice if Camouflage has at least its strength.\n\n[2]: +1 strength.\n\nUse only credits from stealth cards to pay for Camouflage. For this purpose, treat it as an icebreaker.",
    capabilityText: [
      { capabilityKey: bypass, actionLabel: "Use stealth to pass or boost" },
    ],
    localizations: {
      de: {
        title: "Tarnanstrich",
        rulesText:
          "[1]: Passiere das ICE, dem du begegnest, wenn Tarnanstrich mindestens dessen Stärke hat.\n\n[2]: +1 Stärke.\n\nTarnanstrich darf nur Credits von Karten mit Tarnung verwenden. Dabei gilt das Programm als Icebreaker.",
        capabilityText: [
          {
            capabilityKey: bypass,
            actionLabel: "Mit Tarnung passieren oder verstärken",
          },
        ],
      },
      fr: {
        title: "Camouflage",
        rulesText:
          "[1] : Franchissez la glace rencontrée si la force de Camouflage est au moins égale à la sienne.\n\n[2] : +1 en force.\n\nCamouflage ne peut utiliser que des crédits de sources Furtivité et peut les utiliser comme s’il était un brise-glace.",
        capabilityText: [
          {
            capabilityKey: bypass,
            actionLabel:
              "Utiliser la Furtivité pour franchir la glace ou augmenter la force",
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
