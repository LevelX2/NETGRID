import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1034),
    title: "Voluntary Recall",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Forgo your next action when you play Voluntary Recall. Pay any number of agenda points to remove that many Bad Publicity points.",
    localizations: {
      fr: {
        title: "Rappel volontaire",
        rulesText:
          "Renoncez à votre prochaine action lorsque vous jouez Rappel volontaire. Payez autant de points d’Agenda que vous le souhaitez pour retirer autant de points de Mauvaise publicité.",
      },
      de: {
        title: "Freiwilliger Rückruf",
        rulesText:
          "Verzichte beim Spielen dieser Karte auf deine nächste Aktion. Zahle beliebig viele Agendapunkte, um ebenso viele Punkte schlechte Publicity zu entfernen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c034--freiwilliger-rückruf--voluntary-recall (Chrysalid Matrix 1.1e2, Corp S. 4, Zeile 3, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 2 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "play_forgo_action_trade_agenda_for_publicity",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "trade_bad_publicity",
            mode: "corp_agenda_points",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c034",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C034",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
