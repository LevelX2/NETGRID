import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1292),
    title: "WNS License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score an agenda, give the Corp a Bad Publicity point. You may not win by agenda while WNS License is in play.\n\nIf the Corp trashes Licensed by WNS, remove 3 Bad Publicity points from the Corp.\n\nOnly one license can be in play at a time. You cannot play a license while you have one in play.",
    localizations: {
      de: {
        title: "WNS-Lizenz",
        rulesText:
          "Stiehlst du eine Agenda, erhält die Korp 1 Punkt schlechte Publicity. Mit der WNS-Lizenz kannst du nicht durch Agendapunkte gewinnen.\n\nTrasht die Korp diese Lizenz, verliert sie 3 Punkte schlechte Publicity.\n\nNur eine Lizenz darf im Spiel sein. Du kannst keine weitere installieren.",
      },
      fr: {
        title: "Licence WNS",
        rulesText:
          "Lorsque vous volez un Agenda, donnez à la Corpo un point de Mauvaise publicité. Tant que Licence WNS est en jeu, vous ne pouvez pas gagner aux points d’Agenda.\n\nSi la Corpo efface Licence WNS, retirez-lui 3 points de Mauvaise publicité.\n\nUne seule Licence peut être en jeu à la fois. Vous ne pouvez pas jouer de Licence si vous en avez déjà une en jeu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r075--wns-lizenz--wns-license",
        note: "Original-PDF Runner S. 10, Zeile 1 Spalte 3. „Licensed by WNS“ auf derselben Karte bezeichnet die WNS License selbst, keine weitere Karte. Scoring umfasst eine tatsächlich erlangte Agenda; bloß übertragene Punkte zählen nicht. Nur der Runner-Agendasieg wird gesperrt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["license", "bad_publicity"],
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
    runnerAgendaScoreLicense: {
      kind: "bad_publicity_on_score_no_runner_agenda_win",
      scoreBadPublicity: 1,
    },
    runnerLicenseCorpTrash: { kind: "remove_corp_bad_publicity", count: 3 },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r075",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R075",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
