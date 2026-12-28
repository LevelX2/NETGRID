import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const trashMarkedProgram = capabilityKey("access_trash_counter_marked_program");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1171),
    title: "Ghost",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Her account was deleted.\nShe still works here.”",
    rulesText:
      "When Runner accesses Ghost while rezzed, the Corp trashes an installed program with a RIP counter.",
    localizations: {
      de: {
        title: "Geist",
        flavorText:
          "„Ihr Konto wurde gelöscht.\nSie arbeitet hier immer noch.“",
        rulesText:
          "Greift der Runner auf den gerezzten Geist zu, trashe ein installiertes Programm mit einem RIP-Marker.",
      },
      fr: {
        title: "Fantôme",
        flavorText:
          "« Son compte a été supprimé.\nElle travaille toujours ici. »",
        rulesText:
          "Si le Runner accède à Fantôme alors que cette Extension est rezzée, effacez un programme installé portant un pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c071--geist--ghost",
        note: "RIP-C071; Original-PDF S. 9, Zeile 2, Spalte 3.",
      },
      {
        source: "project_ruling",
        reference:
          "docs/architecture/engine/access-runtime-architecture.md#installierte-ziele-freiwillige-zahlung-und-wählende-seite",
        note: "Der installierte Zugriffstrash ohne anderslautende Angabe gehört der Korp.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sysop", "ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: trashMarkedProgram,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "requires_rezzed",
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "trash_installed_runner_cards",
            chooser: "corp",
            target: "program",
            amount: 1,
            requiredTargetCounter: { counterType: "rip", minimum: 1 },
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "strategy_anchor", strategyKey: "corp.ambush_bluff" },
      {
        kind: "line_support",
        lineKey: "corp.ambush_bluff",
        support: "supports",
      },
    ],
    capabilities: [
      {
        capabilityKey: trashMarkedProgram,
        annotations: [
          {
            kind: "target_preference",
            purpose: "trash_installed_runner_programs",
            preferences: [
              "currently_used_breaker",
              "trash_prevention_high_value_program",
              "high_install_cost_or_memory",
            ],
            avoid: ["low_value_program"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c071",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C071",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
