import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1285),
    title: "WorldSat License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Forgo your next action: Break all subroutines on the ICE you are encountering. Use only once per turn.\nIf the Corp trashes this license, forgo your next 2 actions.\nYou cannot install this while a license is in play.",
    localizations: {
      de: {
        title: "WorldSat-Lizenz",
        rulesText:
          "Verzichte auf deine nächste Aktion: Brich alle Subroutinen des ICE, dem du gerade begegnest. Nur einmal pro Zug.\nTrasht die Korp diese Lizenz, verzichte auf deine nächsten 2 Aktionen.\nNicht installierbar, solange eine Lizenz im Spiel ist.",
      },
      fr: {
        title: "Licence WorldSat",
        rulesText:
          "Renoncez à votre prochaine action : brisez toutes les sous-routines de la glace rencontrée. Une fois par tour.\nSi la Corpo détruit cette licence, renoncez à vos 2 prochaines actions.\nImpossible d’installer si une autre licence est en jeu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r076--worldsat-lizenz--worldsat-license",
        note: "Original-PDF S. 10, Zeile 1, Spalte 4; App-ID 1253 ist belegt. Kosten sind die nächste verfügbare Aktion, kein Klick beim Aktivieren und keine Überlastung. Beide Schulden können kumulieren.",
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
    runnerLicenseEncounterBreak: {
      kind: "break_encounter_all_for_action_debt",
      debt: 1,
      oncePerTurn: true,
    },
    runnerLicenseCorpTrash: { kind: "runner_forgo_actions", amount: 2 },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r076",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R076",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
