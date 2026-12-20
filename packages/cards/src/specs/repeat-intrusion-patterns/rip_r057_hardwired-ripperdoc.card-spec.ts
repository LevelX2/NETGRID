import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1268),
    title: "Hardwired, Ripperdoc",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, [6]: Remove 1 brain damage.\nReduce the installation cost of cybernetic hardware by [2], to a minimum of [0].\nThe Corp can trash Hardwired, Ripperdoc by taking an action to spend [4].",
    localizations: {
      de: {
        title: "Hardwired, Ripperdoc",
        rulesText:
          "A, [6]: Entferne 1 Hirnschaden.\nSenke die Installationskosten kybernetischer Hardware um [2] auf mindestens [0].\nDie Korp darf eine Aktion ausgeben und [4] zahlen, um „Hardwired, Ripperdoc“ zu trashen.",
      },
      fr: {
        title: "Hardwired, chirurgien clandestin",
        rulesText:
          "A, [6] : Retirez 1 dégât cérébral.\nRéduisez de [2] le coût d’installation des matériels Cybernétique, jusqu’à un minimum de [0].\nLa Corpo peut effacer Hardwired, chirurgien clandestin en dépensant une action et [4].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r057--hardwired-ripperdoc",
        note: "RIP-R057, PDF S. 8. Die kalkulatorische ID 1234 ist belegt; eigene App-ID 1268. Hirnschaden ist der bestehende Kernschaden im Spielzustand. Die Entfernung stellt die Handkapazität wieder her, zieht aber keine Karten und verhindert keinen neuen Schaden.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "medtech", "unique"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    runnerCoreDamageRepair: {
      capabilityKey: capabilityKey("pay_to_remove_one_core_damage"),
      addressability: ["action", "plan", "quote", "debug"],
      kind: "remove_one_core_damage",
      cost: { clicks: 1, credits: 6 },
      visibility: "public",
    },
    modifiers: [
      {
        kind: "runner_install_cost",
        operation: "reduce",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        visibility: "public",
        appliesTo: { cardType: "hardware", requiredSubtype: "cybernetics" },
      },
    ],
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_installed_runner_resource"),
      addressability: ["action", "plan", "quote", "debug"],
      kind: "corp_trash_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 4 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r057",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R057",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
