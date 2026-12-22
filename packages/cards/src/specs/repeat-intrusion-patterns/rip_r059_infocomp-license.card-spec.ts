import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1283),
    title: "Infocomp License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "On install, choose Black Ops, Gray Ops or Research.\nA, A, [5]: Choose one of these agenda types.\nWhen you steal an agenda of the chosen type, gain 1 additional agenda point.\nYou cannot install this while a license is in play.",
    localizations: {
      de: {
        title: "Infocomp-Lizenz",
        rulesText:
          "Wähle bei der Installation Schwarze Operation, Graue Operation oder Forschung als Agendatyp.\nA, A, [5]: Wähle erneut einen dieser Agendatypen.\nStiehlst du eine Agenda des gewählten Typs, erhältst du 1 zusätzlichen Agendapunkt.\nSolange eine Lizenz im Spiel ist, darfst du keine weitere installieren.",
      },
      fr: {
        title: "Licence Infocomp",
        rulesText:
          "À l’installation, choisissez un type d’Agenda parmi\nOpération secrète,\nOpération grise\net Recherche.\nA, A, [5] : Choisissez à nouveau un de ces types d’Agenda.\nSi vous volez un Agenda du type choisi, gagnez 1 point d’Agenda supplémentaire.\nTant qu’une Licence est en jeu, vous ne pouvez pas en installer une autre.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r059--infocomp-lizenz--infocomp-license",
        note: "Original-PDF S. 8, Zeile 1, Spalte 3. App-ID 1236 ist belegt. Original EN calls Runner scoring the usual Runner steal; effect does not apply to a non-steal move. Additional points persist on the stolen agenda.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["license"],
      numeric: {
        installCost: 5,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerAgendaSubtypeLicense: {
      kind: "bonus_for_stealing_chosen_agenda_subtype",
      choices: ["black_ops", "gray_ops", "research"],
      retargetClicks: 2,
      retargetCredits: 5,
      bonusAgendaPoints: 1,
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r059",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R059",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
