import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1059),
    title: "Markus, Apprentice Sysop",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Immediately trash any installed icebreaker with negative strength.\nPut a −1 strength counter on an installed icebreaker: Once on your turn, gain an action only to run HQ or R&D. You cannot steal or trash accessed cards. If successful, choose one stored ice you access there and a fort. The Corp must install it outermost on that fort and rez it, both free.",
    localizations: {
      fr: {
        title: "Markus, apprenti administrateur système",
        rulesText:
          "Effacez immédiatement tout brise-glace installé dont la force est négative.\nPlacez un pion −1 en force sur un brise-glace installé : une fois pendant votre tour, gagnez une action utilisable uniquement pour un piratage du HQ ou de la R&D. Vous ne pouvez ni voler ni effacer les cartes auxquelles vous accédez. En cas de réussite, choisissez une glace stockée à laquelle vous accédez et un fort. La Corpo doit installer cette glace à la position la plus extérieure de ce fort, puis la rezzer, le tout sans frais.",
      },
      de: {
        title: "Markus, Sysop in Ausbildung",
        rulesText:
          "Trashe installierte Icebreaker mit negativer Stärke sofort.\nLege einen −1-Stärkemarker auf einen installierten Icebreaker: Einmal im eigenen Zug eine Aktion nur für einen Run auf HQ oder F&E erhalten. Beim Zugriff nichts stehlen oder trashen. Wähle bei Erfolg ein dort gespeichertes ICE, auf das du zugreifst, und ein Fort. Die Korp muss es dort außen gratis installieren und rezzen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r022--markus-sysop-in-ausbildung--markus-apprentice-sysop (Chrysalid Matrix 1.1e2, Runner S. 3, Zeile 2, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection"],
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
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey(
        "central_run_strength_marker_access_ice_install",
      ),
      addressability: ["action", "plan", "quote", "debug"],
      kind: "central_run_strength_marker_access_ice_install",
      penaltyCounters: 1,
      activation: "once_per_own_turn",
      permittedServers: ["hq", "rd"],
      trashNegativeInstalledBreakers: true,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r022",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R022",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
