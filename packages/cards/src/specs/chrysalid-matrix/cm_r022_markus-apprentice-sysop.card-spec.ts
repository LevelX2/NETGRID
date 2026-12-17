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
      "As soon as any installed icebreaker has a negative strength, trash it. Put a –1 strength counter on an installed icebreaker: Gain an action which you may only use to make a run on HQ or R&D. If run is successful and you access any ice stored in this fort, choose one of those ice cards and one data fort. You may not trash nor steal any card you access during this run. The Corp must install and rez that ice on that fort, at no cost, in the outermost position. Use this ability only once per turn and only during your turn.",
    localizations: {
      de: {
        title: "Markus, Sysop in Ausbildung",
        rulesText:
          "Sobald ein installierter Icebreaker eine negative Stärke hat, trashe ihn.\nLege einen −1-Stärkemarker auf einen installierten Icebreaker: Erhalte eine Aktion, die du nur für einen Run auf HQ oder F&E nutzen darfst. Ist der Run erfolgreich und greifst du auf dort gespeicherte ICE zu, wähle eine dieser ICE-Karten und ein Datenfort. Du darfst keine Karte trashen oder stehlen, auf die du während dieses Runs zugreifst. Die Korp muss das gewählte ICE kostenlos an der äußersten Position dieses Forts installieren und rezzen. Nutze diese Fähigkeit nur einmal pro Zug und nur in deinem Zug.",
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
