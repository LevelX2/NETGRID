import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(694),
    title: "Back Online",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Immediately after you complete your first normal maintenance action during your turn, you may start a run without spending an additional action. Use this ability only once per turn across all copies.",
    flavorText: "“Hear that? She’s running again.”",
    localizations: {
      fr: {
        title: "De nouveau en ligne",
        rulesText:
          "Immédiatement après avoir terminé votre première action normale de Maintenance pendant votre tour, vous pouvez commencer un piratage sans dépenser d’action supplémentaire. N’utilisez cette capacité qu’une fois par tour, tous exemplaires confondus.",
        flavorText: "« Tu entends ? Elle repart en piratage. »",
      },
      de: {
        title: "Wieder am Netz",
        rulesText:
          "Unmittelbar nach deiner ersten abgeschlossenen normalen Wartungsaktion im eigenen Zug darfst du ohne zusätzliche Aktion einen Run beginnen. Nur einmal pro Zug über alle Exemplare.",
        flavorText: "„Hört ihr das? Sie läuft wieder.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-3d7edd54-6034-4e26-875d-cb7bbb6d6767:baccca42371ea6e8498e8d73714fc7aba42ddb9aed6145ae161555cd38b38139",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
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
    lifecycle: {
      on_runner_normal_maintenance: { kind: "optional_run_after_first", visibility: "public" },
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r37",
      setId: "maintenance-window",
      collectorNumber: "MW-R37",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
