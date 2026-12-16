import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const removeOne = capabilityKey("license_remove_one_tag");
const removeAll = capabilityKey("license_remove_all_tags");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1282),
    title: "Danshi License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Remove one tag.\nA, [4]: Remove all tags.\nIf the Corp trashes this license, draw 2 cards.\nOnly one license can be in play. You cannot install one while another is in play.",
    capabilityText: [
      { capabilityKey: removeOne, actionLabel: "Remove one tag" },
      { capabilityKey: removeAll, actionLabel: "Remove all tags" },
    ],
    localizations: {
      de: {
        title: "Danshi-Lizenz",
        rulesText:
          "A: Entferne einen Tag.\nA, [4]: Entferne alle Tags.\nTrasht die Korp diese Lizenz, ziehe 2 Karten.\nNur eine Lizenz darf im Spiel sein. Du kannst keine weitere installieren.",
        capabilityText: [
          { capabilityKey: removeOne, actionLabel: "Einen Tag entfernen" },
          { capabilityKey: removeAll, actionLabel: "Alle Tags entfernen" },
        ],
      },
      fr: {
        title: "Licence Danshi",
        rulesText:
          "A : Retirez un tag.\nA, [4] : Retirez tous vos tags.\nSi la Corpo détruit cette licence, piochez 2 cartes.\nUne seule licence peut être en jeu. Vous ne pouvez pas installer une autre licence si vous en avez déjà une.",
        capabilityText: [
          { capabilityKey: removeOne, actionLabel: "Retirer un tag" },
          { capabilityKey: removeAll, actionLabel: "Retirer tous les tags" },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r053--danshi-lizenz--danshi-license",
        note: "Original-PDF S. 7, Zeile 2, Spalte 1. App-ID 1230 ist belegt. A [4] ist der gesamte Preis der zweiten Aktion. Kartenziehen nur bei tatsächlichem Korp-Trash aus dem Spiel.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["license"],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerLicenseCorpTrash: { kind: "runner_draw_cards", count: 2 },
    abilities: [
      {
        capabilityKey: removeOne,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        condition: { kind: "runner_is_tagged" },
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "remove_tags",
            recipient: "runner",
            mode: "amount",
            amount: 1,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: removeAll,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        condition: { kind: "runner_is_tagged" },
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 4 },
        ],
        effects: [
          {
            kind: "remove_tags",
            recipient: "runner",
            mode: "all",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r053",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R053",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
