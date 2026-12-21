import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1262),
    title: "Chuck Lie, Police Detective",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, the Corp must show you one card stored in HQ for each Chuck Lie, Police Detective in play.\nThe Corp may trash a Chuck Lie, Police Detective by taking an action to spend [1].",
    localizations: {
      de: {
        title: "Chuck Lie, Kriminalbeamter",
        rulesText:
          "Zu Beginn deines Zuges muss die Korp dir für jede Kopie von „Chuck Lie, Kriminalbeamter“ im Spiel eine im HQ gespeicherte Karte zeigen.\nDie Korp darf eine Aktion ausgeben und [1] zahlen, um „Chuck Lie, Kriminalbeamter“ zu trashen.",
      },
      fr: {
        title: "Chuck Lie, inspecteur de police",
        rulesText:
          "Au début de votre tour, la Corpo doit vous montrer une carte stockée dans le HQ par exemplaire de Chuck Lie, inspecteur de police en jeu.\nLa Corpo peut effacer un exemplaire de Chuck Lie, inspecteur de police en dépensant une action et [1].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r051--chuck-lie-kriminalbeamter--chuck-lie-police-detective",
        note: "RIP-R051; Runner Seite 7, Zeile 1, Spalte 3. Die Korp zeigt verschiedene vorhandene HQ-Karten bis zur Anzahl der aktiven Kopien. Nur der Runner erhält die private Vorschau.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "cop"],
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
    runnerStartPrivateInspection: {
      capabilityKey: capabilityKey("corp_show_hq_per_copy_at_runner_start"),
      addressability: ["plan", "debug"],
      kind: "corp_select_hq_per_source",
      cardsPerSource: 1,
      visibility: "hidden_info_barrier",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_resource_source"),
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
      printingId: "repeat_intrusion_patterns_rip-r051",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R051",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
