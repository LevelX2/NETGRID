import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const removeRip = capabilityKey("remove_rip_from_chosen_breaker");
const addStrength = capabilityKey("add_strength_to_chosen_breaker");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1190),
    title: "Programmer's Toolkit",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Remove a RIP counter from an icebreaker.\n1 action + [6]: Put a +1 strength counter on an icebreaker.",
    capabilityText: [
      { capabilityKey: removeRip, actionLabel: "Remove one RIP counter" },
      {
        capabilityKey: addStrength,
        actionLabel: "Place one +1 strength counter",
      },
    ],
    localizations: {
      de: {
        title: "Programmierwerkzeug",
        rulesText:
          "1 Aktion: Entferne einen RIP-Marker von einem Icebreaker.\n1 Aktion + [6]: Lege einen +1-Stärkemarker auf einen Icebreaker.",
        capabilityText: [
          {
            capabilityKey: removeRip,
            actionLabel: "Entferne einen RIP-Marker",
          },
          {
            capabilityKey: addStrength,
            actionLabel: "Lege einen +1-Stärkemarker",
          },
        ],
      },
      fr: {
        title: "Boîte à outils du programmeur",
        rulesText:
          "1 action : Retirez un pion RIP d’un brise-glace.\n1 action + [6] : Placez un pion +1 en force sur un brise-glace.",
        capabilityText: [
          { capabilityKey: removeRip, actionLabel: "Retirer un pion RIP" },
          {
            capabilityKey: addStrength,
            actionLabel: "Placer un pion +1 en force",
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
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r013--programmierwerkzeug--programmers-toolkit",
        note: "RIP-R013; Original-PDF Runner S. 2, Zeile 2, Spalte 1.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        kind: "activated",
        capabilityKey: removeRip,
        addressability: ["plan", "action", "quote", "debug"],
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "mutate_chosen_runner_icebreaker_counter",
            counterType: "rip",
            delta: -1,
            visibility: "public",
          },
        ],
      },
      {
        kind: "activated",
        capabilityKey: addStrength,
        addressability: ["plan", "action", "quote", "debug"],
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 6 },
        ],
        effects: [
          {
            kind: "mutate_chosen_runner_icebreaker_counter",
            counterType: "breaker_strength_bonus",
            delta: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r013",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R013",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
