import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(326),
    title: "Temple Microcode Outlet",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“Admission is free.\nRevelation costs extra.”",
    rulesText:
      "Search your stack for a program.\nShow that program to the Corp, and then bring it into your hand.\nShuffle your stack afterwards.",
    localizations: {
      fr: {
        title: "Magasin de microcode Temple",
        flavorText: "« Entrée libre.\nRévélation en supplément. »",
        rulesText:
          "Cherchez un programme dans votre pile.\nMontrez-le à la Corpo,\npuis ajoutez-le à votre main.\nMélangez ensuite votre pile.",
      },
      de: {
        title: "Temple-Microcode-Verkauf",
        flavorText: "„Der Eintritt ist frei.\nDie Offenbarung kostet extra.“",
        rulesText:
          "Durchsuche deinen Stack nach einem Programm.\nZeige dieses Programm der Korp und nimm es dann auf deine Hand.\nMische danach deinen Stack.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_114_temple-microcode-outlet",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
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
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_search_stack_to_grip"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "program",
            revealToCorp: true,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "line_support",
        lineKey: "runner.search.breaker",
        support: "supports",
      },
      {
        kind: "target_preference",
        purpose: "program_search",
        preferences: [
          "program_repairs_missing_coverage",
          "program_preserves_run_goal",
        ],
        avoid: [],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_114_temple-microcode-outlet",
      setId: "originalset-v1",
      collectorNumber: "114",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
