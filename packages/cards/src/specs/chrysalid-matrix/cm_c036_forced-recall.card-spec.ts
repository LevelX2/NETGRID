import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1036),
    title: "Forced Recall",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner has at least 2 tags and has made at least 2 runs this game. Choose an installed program (neither stealth nor daemon) or installed hardware (neither cybernetics nor chip). If multiple copies are in play, pay [1] per installed copy, including the chosen one, to uninstall them all and return them to Runner’s hand.",
    localizations: {
      fr: {
        title: "Rappel forcé",
        rulesText:
          "Ne jouez cette carte que si le Runner a au moins 2 tags et a effectué au moins 2 piratages pendant cette partie. Choisissez un programme installé (ni Furtivité ni Démon) ou un matériel installé (ni Cybernétique ni Puce). Si plusieurs exemplaires sont en jeu, payez [1] par exemplaire installé, y compris celui choisi, pour tous les désinstaller et les remettre dans la main du Runner.",
      },
      de: {
        title: "Erzwungener Rückruf",
        rulesText:
          "Spiele diese Karte nur bei mindestens 2 Tags und 2 bisherigen Runs des Runners. Wähle ein installiertes Programm (weder Tarnung noch Daemon) oder installierte Hardware (weder Kybernetik noch Chip). Bei mehreren Kopien zahle [1] je installierter Kopie, auch für die gewählte, und gib alle auf die Hand des Runners zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c036--erzwungener-rückruf--forced-recall",
        note: "CM-C036, Korp Seite 4 Zeile 3 Spalte 3. Partieweite Runversuche, eine einzelne Kopie löst keine Rückgabe aus; zulässige Mehrfachkopien kosten einzeln je einen Credit.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 5 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("corp_return_installed_runner_title_copies"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "return_installed_runner_title_copies",
      minimumRunnerTags: 2,
      minimumLifetimeRuns: 2,
      creditPerCopy: 1,
      excludedProgramSubtypes: ["stealth", "daemon"],
      excludedHardwareSubtypes: ["cybernetics", "chip"],
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c036",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C036",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
