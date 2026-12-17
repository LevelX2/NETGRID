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
      "Play only if Runner has two or more tags and only if he or she has made at least two runs during this game. Choose an installed non-stealth non-daemon program or a non-cybernetics non-chip piece of hardware. If Runner has more than one copy of that card in play, pay [1] for each installed copy of that card, including the original chosen, to uninstall all of those cards and force Runner to bring them back into his or her hand.",
    localizations: {
      de: {
        title: "Erzwungener Rückruf",
        rulesText:
          "Spiele diese Karte nur, wenn der Runner mindestens zwei Tags hat und in dieser Partie mindestens zwei Runs durchgeführt hat. Wähle ein installiertes Programm ohne die Untertypen Tarnung und Daemon oder eine installierte Hardware ohne die Untertypen Kybernetik und Chip. Hat der Runner mehr als eine Kopie dieser Karte im Spiel, zahle [1] für jede installierte Kopie einschließlich der gewählten Karte, um alle diese Karten zu deinstallieren und den Runner zu zwingen, sie auf die Hand zu nehmen.",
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
