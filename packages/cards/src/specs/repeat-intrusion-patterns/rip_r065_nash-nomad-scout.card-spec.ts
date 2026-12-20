import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1297),
    title: "Nash, Nomad Scout",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While there is a Nash, Nomad Scout in play, the Corp cannot trash any of your resources except a Nash, Nomad Scout.\n\nThe Corp may trash Nash, Nomad Scout by taking an action to spend [2].",
    localizations: {
      de: {
        title: "Nash, Nomadenspäher",
        rulesText:
          "Solange mindestens eine Kopie von „Nash, Nomadenspäher“ im Spiel ist, kann die Korp von deinen Ressourcen nur Kopien von „Nash, Nomadenspäher“ trashen.\n\nDie Korp darf eine Aktion ausgeben und [2] zahlen, um „Nash, Nomadenspäher“ zu trashen.",
      },
      fr: {
        title: "Nash, éclaireur nomade",
        rulesText:
          "Tant qu’un exemplaire de Nash, éclaireur nomade est en jeu, la Corpo ne peut effacer aucune de vos ressources, à l’exception de Nash, éclaireur nomade.\n\nLa Corpo peut effacer Nash, éclaireur nomade en dépensant une action et [2].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r065--nash-nomadenspäher--nash-nomad-scout",
        note: "Original-PDF Runner S. 9, Zeile 1 Spalte 1. Keine Nash-Kopie ist geschützt. Offene und verdeckte andere Ressourcen sind vor Korp-Trash geschützt, nicht vor Runner-Kosten, Regelbereinigung oder Rückgabe.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "nomad"],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerInstalledCorpTrashProhibition: {
      kind: "protect_other_installed_runner_resources",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_nash_source"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_trash_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 2 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "protect_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r065",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R065",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
