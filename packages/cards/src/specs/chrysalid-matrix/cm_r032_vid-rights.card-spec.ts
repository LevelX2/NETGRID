import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1069),
    title: "Vid Rights",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Remove any number of Bad Publicity points from the Corp. Gain [3] for each Bad Publicity point removed in this way.",
    localizations: {
      fr: {
        title: "Droits vidéo",
        rulesText:
          "Retirez à la Corpo autant de points de Mauvaise publicité que vous le souhaitez. Gagnez [3] par point ainsi retiré.",
      },
      de: {
        title: "Videorechte",
        rulesText:
          "Entferne beliebig viele Punkte schlechte Publicity von der Korp. Erhalte [3] für jeden so entfernten Punkt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r032--videorechte--vid-rights (Chrysalid Matrix 1.1e2, Runner S. 4, Zeile 2, Spalte 2)",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("play_remove_bad_publicity_for_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "trade_bad_publicity",
            mode: "runner_gain_credits",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r032",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R032",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
