import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1294),
    title: "Selective Recall",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner is tagged. Gain 3 Bad Publicity points. Search the Runner's stack, then select a card. Trash all installed copies of the selected card. Place in the Runner's trash all copies of the selected card from the Runner's stack. The Runner must reshuffle the stack afterwards.",
    localizations: {
      de: {
        title: "Selektiver Rückruf",
        rulesText:
          "Spiele diese Karte nur, wenn der Runner getaggt ist. Erhalte 3 Punkte schlechte Publicity. Durchsuche den Stack des Runners und wähle dann eine Karte. Trashe alle installierten Kopien der gewählten Karte. Lege alle Kopien der gewählten Karte aus dem Stack des Runners in seine Ablage. Danach muss der Runner seinen Stack mischen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c052--selektiver-rückruf--selective-recall",
        note: "Original-PDF Korp S. 7, Zeile 1 Spalte 4. Schlechte Publicity vor der privaten Suche; echter installierter Trash vor dem offenen Ablegen von Kopien aus dem Stack.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bad_publicity"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 8 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("recall_selected_runner_stack_definition"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "recall_runner_stack_definition",
      badPublicity: 3,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c052",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C052",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
