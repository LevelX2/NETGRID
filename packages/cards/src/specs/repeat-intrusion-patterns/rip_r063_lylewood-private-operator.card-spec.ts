import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1296),
    title: "Lylewood, Private Operator",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While there is a Lylewood, Private Operator in play, the Corp cannot trash any of your hardware.\n\nThe Corp may trash a Lylewood, Private Operator by taking an action to spend [2].",
    localizations: {
      de: {
        title: "Lylewood, freier Techniker",
        rulesText:
          "Solange mindestens eine Kopie von „Lylewood, freier Techniker“ im Spiel ist, kann die Korp keine deiner Hardwarekarten trashen.\n\nDie Korp darf eine Aktion ausgeben und [2] zahlen, um „Lylewood, freier Techniker“ zu trashen.",
      },
      fr: {
        title: "Lylewood, technicien indépendant",
        rulesText:
          "Tant qu’un exemplaire de Lylewood, technicien indépendant est en jeu, la Corpo ne peut effacer aucun de vos matériels.\n\nLa Corpo peut effacer un exemplaire de Lylewood, technicien indépendant en dépensant une action et [2].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r063--lylewood-freier-techniker--lylewood-private-operator",
        note: "Original-PDF Runner S. 8, Zeile 2 Spalte 3. Nur Korp-Trash öffentlicher und verdeckter installierter Hardware, nicht Selbsttrash, Regelbereinigung oder direkter Zonenwechsel. Letzte aktive Kopie entscheidet.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "tech"],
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
      kind: "protect_installed_runner_hardware",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_lylewood_source"),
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
      printingId: "repeat_intrusion_patterns_rip-r063",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R063",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
