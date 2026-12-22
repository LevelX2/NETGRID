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
      "When you steal an agenda, give the Corp 1 Bad Publicity point.\nWhile WNS License is in play, you cannot win by agenda points.\n\nIf the Corp trashes WNS License, remove 3 Bad Publicity points from the Corp.\n\nYou cannot install a license while another license is in play.",
    localizations: {
      de: {
        title: "WNS-Lizenz",
        rulesText:
          "Stiehlst du eine Agenda, erhält die Korp 1 Punkt schlechte Publicity.\nMit der WNS-Lizenz kannst du nicht durch Agendapunkte gewinnen.\n\nTrasht die Korp diese Lizenz, verliert sie 3 Punkte schlechte Publicity.\n\nSolange eine Lizenz im Spiel ist, darfst du keine weitere installieren.",
      },
      fr: {
        title: "Licence WNS",
        rulesText:
          "Lorsque vous volez un Agenda, donnez à la Corpo 1 point de Mauvaise publicité.\nTant que Licence WNS est en jeu, vous ne pouvez pas gagner aux points d’Agenda.\n\nSi la Corpo efface Licence WNS, retirez-lui 3 points de Mauvaise publicité.\n\nTant qu’une Licence est en jeu, vous ne pouvez pas en installer une autre.",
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
