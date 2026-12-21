import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1265),
    title: "Weasel, Street Punk",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, look at one card from the top of your Stack for each Weasel, Street Punk in play. Return the cards to the Stack in the same order.\nThe Corp may trash a Weasel, Street Punk by taking an action to spend [1].",
    localizations: {
      de: {
        title: "Weasel, Straßenpunk",
        rulesText:
          "Sieh dir zu Beginn deines Zuges für jede Kopie von „Weasel, Straßenpunk“ im Spiel eine Karte von oben aus deinem Stack an. Lege die Karten in derselben Reihenfolge zurück auf den Stack.\nDie Korp darf eine Aktion ausgeben und [1] zahlen, um „Weasel, Straßenpunk“ zu trashen.",
      },
      fr: {
        title: "Weasel, punk des rues",
        rulesText:
          "Au début de votre tour, regardez une carte du sommet de votre pile par exemplaire de Weasel, punk des rues en jeu. Replacez ces cartes sur votre pile dans le même ordre.\nLa Corpo peut effacer un exemplaire de Weasel, punk des rues en dépensant une action et [1].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r074--weasel-straßenpunk--weasel-street-punk",
        note: "RIP-R074; Runner Seite 10, Zeile 1, Spalte 2. Private Vorschau bis zur Anzahl verfügbarer Stackkarten, ohne Zug, Mischen oder Neuordnung.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "fixer"],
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
      capabilityKey: capabilityKey("look_runner_stack_per_copy_at_turn_start"),
      addressability: ["plan", "debug"],
      kind: "look_runner_stack_per_source",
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
      printingId: "repeat_intrusion_patterns_rip-r074",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R074",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
