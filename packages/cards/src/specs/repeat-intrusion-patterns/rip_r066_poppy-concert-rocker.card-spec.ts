import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1269),
    title: "Poppy, Concert Rocker",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you trash a node or upgrade, gain [2].\nThe Corp can trash Poppy, Concert Rocker by taking an action to spend [1].",
    localizations: {
      de: {
        title: "Poppy, Konzertrockerin",
        rulesText:
          "Erhalte [2], wenn du eine Node oder ein Upgrade trashst.\nDie Korp darf eine Aktion ausgeben und [1] zahlen, um „Poppy, Konzertrockerin“ zu trashen.",
      },
      fr: {
        title: "Poppy, rockeuse de scène",
        rulesText:
          "Chaque fois que vous effacez un Node ou une Extension, gagnez [2].\nLa Corpo peut effacer Poppy, rockeuse de scène en dépensant une action et [1].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r066--poppy-konzertrockerin--poppy-concert-rocker",
        note: "RIP-R066, PDF S. 9. Die kalkulatorische ID 1243 ist belegt; eigene App-ID 1269. Je installiertem Exemplar und tatsächlich durch den Runner getrashtem Node oder Upgrade; kein Ertrag durch bloßen Zugriff, Korp-Trash oder Regel-Cleanup. Ertrag erst nach der tatsächlichen Bewegung ins Archiv, nicht als Zahlungsmittel für diesen Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "rockerboy"],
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
    runnerCorpTrashReward: {
      capabilityKey: capabilityKey("gain_per_runner_node_or_upgrade_trash"),
      addressability: ["plan", "quote", "debug"],
      kind: "gain_per_node_or_upgrade_trashed_by_runner",
      creditsPerCard: 2,
      visibility: "public",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_installed_runner_resource"),
      addressability: ["action", "plan", "quote", "debug"],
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
      printingId: "repeat_intrusion_patterns_rip-r066",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R066",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
