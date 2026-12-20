import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1258),
    title: "Derek, Street Ronin",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Reduce the trash cost of nodes and upgrades by [1] to a minimum of [0].\n\nThe Corp can trash Derek, Street Ronin by taking an action to spend [1].",
    localizations: {
      de: {
        title: "Derek, Straßenronin",
        rulesText:
          "Senke die Trashkosten von Nodes und Upgrades um [1] auf mindestens [0].\n\nDie Korp darf eine Aktion ausgeben und [1] zahlen, um Derek, Straßenronin zu trashen.",
      },
      fr: {
        title: "Derek, rônin des rues",
        rulesText:
          "Réduisez le coût d’effacement des Nodes et des Extensions de [1], jusqu’à un minimum de [0].\n\nLa Corpo peut effacer Derek, rônin des rues en dépensant une action et [1].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=7",
        note: "RIP-R054; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. App ID 1231 is already occupied; printing and collector IDs preserve the original source binding.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "solo"],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "trash_cost",
        operation: "decrease",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
        appliesTo: { cardType: "asset" },
        sameServerAsSource: false,
        targetScope: "stored_and_installed",
      },
      {
        kind: "trash_cost",
        operation: "decrease",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
        appliesTo: { cardType: "upgrade" },
        sameServerAsSource: false,
        targetScope: "stored_and_installed",
      },
    ],
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_installed_runner_resource"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_trash_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 1 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r054",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R054",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
