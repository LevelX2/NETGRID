import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1031),
    title: "Quick and Dirty Media Wipe",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Remove up to two Virus counters. You may pay [6] to play Quick and Dirty Media Wipe at the start of your turn, without taking an action to do so.",
    localizations: {
      fr: {
        title: "Purge de médias à la va-vite",
        rulesText:
          "Retirez jusqu’à deux pions Virus. Vous pouvez payer [6] pour jouer Purge de médias à la va-vite au début de votre tour sans dépenser d’action.",
      },
      de: {
        title: "Medienbereinigung auf die Schnelle",
        rulesText:
          "Entferne bis zu zwei Virus-Counter. Du darfst [6] zahlen, um diese Karte zu Beginn deines Zuges zu spielen, ohne dafür eine Aktion auszugeben.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c031--medienbereinigung-auf-die-schnelle--quick-and-dirty-media-wipe",
        note: "CM-C031, Korp Seite 4 Zeile 2 Spalte 1; einzelne Virusmarker auch aus demselben Pool; alternativer Startpreis vor Pflichtzug.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_select_individual_virus_counters_to_remove",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "selective_virus_counter_removal",
      maximum: 2,
      turnStartCredits: 6,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c031",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C031",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
