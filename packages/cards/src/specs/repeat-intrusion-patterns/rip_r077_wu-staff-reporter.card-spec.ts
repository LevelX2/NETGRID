import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1275),
    title: "Wu, Staff Reporter",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, look at one card from the top of R&D per Wu in play. Return them in order. Then the Corp may pay [1] to shuffle R&D.\nThe Corp may spend an action and [1] to trash Wu.",
    localizations: {
      de: {
        title: "Wu, Redaktionsreporter",
        rulesText:
          "Sieh dir zu Beginn deines Zuges für jedes Exemplar von Wu im Spiel eine Karte von oben aus F&E an. Lege die Karten in derselben Reihenfolge zurück. Danach darf die Korp [1] zahlen, um F&E zu mischen.\nDie Korp darf eine Aktion ausgeben und [1] zahlen, um Wu zu trashen.",
      },
      fr: {
        title: "Wu, journaliste de la rédaction",
        rulesText:
          "Au début de votre tour, regardez une carte du sommet de la R&D par exemplaire de Wu, journaliste de la rédaction en jeu. Replacez ces cartes dans le même ordre. La Corpo peut ensuite payer [1] pour mélanger la R&D.\nLa Corpo peut dépenser une action et [1] pour effacer Wu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r077--wu-redaktionsreporter--wu-staff-reporter",
        note: "RIP-R077; Runner Seite 10, Zeile 2, Spalte 1. Private F&E-Vorschau bis zur Zahl verfügbarer Karten. Keine Neuordnung durch den Runner; nur die sofortige gegnerische 1-Credit-Reaktion mischt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "media"],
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
      capabilityKey: capabilityKey("look_corp_rd_per_copy_then_offer_shuffle"),
      addressability: ["plan", "debug"],
      kind: "look_corp_rd_per_source",
      corpShuffleCreditCost: 1,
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
      printingId: "repeat_intrusion_patterns_rip-r077",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R077",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
