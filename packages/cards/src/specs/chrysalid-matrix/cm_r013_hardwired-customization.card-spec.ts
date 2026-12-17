import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1050),
    title: "Hardwired Customization",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action during each of your turns, which you must use, but only to make a run. You may not trash any of the Corp’s cards that you access during runs.\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    localizations: {
      de: {
        title: "Fest verdrahtet",
        rulesText:
          "Erhalte in jedem deiner Züge eine zusätzliche Aktion. Du musst sie nutzen und darfst damit nur einen Run durchführen. Du darfst keine Karten der Korp trashen, auf die du während eines Runs zugreifst.\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r013--fest-verdrahtet--hardwired-customization",
        note: "CM-R013, Runner Seite 2 Zeile 2 Spalte 1; verpflichtende einzelne Run-Aktion und dauerhaftes Verbot für Runner-Trash von Zugriffskarten.",
      },
      {
        source: "comprehensive_rules",
        reference: "docs/source/Netrunner Errata 1.70.md",
        note: "Forgoing Actions: zweckgebundene Aktionen können eine erzwungene Aktionsschuld erfüllen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    modifiers: [
      {
        kind: "runner_mandatory_run_action",
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
      {
        kind: "runner_corp_trash_prohibition",
        accessOnly: true,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "run_pressure" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r013",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R013",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
