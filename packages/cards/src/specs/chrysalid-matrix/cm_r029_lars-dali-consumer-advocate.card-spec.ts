import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const taggedDeparture = capabilityKey(
  "tagged_end_turn_unpreventable_self_trash",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1066),
    title: "Lars Dali, Consumer Advocate",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, lose [2] and forgo your next action. If tagged at the end of your turn, trash Lars Dali. This cannot be prevented.\nAgendas with a title the Corp has already scored have +2 difficulty.\nOnly one unique card per title may be in play. Trash all extra copies.",
    capabilityText: [
      {
        capabilityKey: taggedDeparture,
        actionLabel: "Trash Lars if still tagged (cannot be prevented)",
      },
    ],
    localizations: {
      fr: {
        title: "Lars Dali, défenseur des consommateurs",
        rulesText:
          "Au début de votre tour, perdez [2] et renoncez à votre prochaine action. Si vous êtes tagué à la fin de votre tour, effacez Lars Dali. Cet effacement ne peut pas être prévenu.\nLes Agendas dont le titre correspond à celui d’un Agenda déjà marqué par la Corpo ont une difficulté de +2.\nUne seule carte unique de chaque titre peut être en jeu. Effacez toutes les copies supplémentaires.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("tagged_end_turn_unpreventable_self_trash"),
            actionLabel: "Effacer Lars si vous êtes encore tagué (ne peut pas être prévenu)",
          },
        ],
      },
      de: {
        title: "Lars Dali, Verbraucherschützer",
        rulesText:
          "Zu Beginn deines Zuges verliere [2] und verzichte auf deine nächste Aktion. Hast du bei Zugende einen Tag oder mehr, trashe Lars Dali unverhinderbar.\nVon der Korp bereits gewertete Agendatitel haben +2 Entwicklungsbedarf.\nNur eine einzigartige Karte je Titel im Spiel. Trashe alle überzähligen Kopien.",
        capabilityText: [
          {
            capabilityKey: taggedDeparture,
            actionLabel:
              "Lars bei bestehender Markierung unwiderruflich trashen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=4",
        note: "CM-R029; Chrysalid Matrix v1.1e2, Runner Seite 4, Zeile 1, Spalte 2; DE/EN aus docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection"],
      numeric: {
        installCost: 6,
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
    lifecycle: {
      start_of_runner_turn: [
        {
          effects: [
            {
              kind: "lose_credits",
              recipient: "controller",
              mode: "amount",
              amount: 2,
              visibility: "public",
            },
            { kind: "forgo_runner_actions", amount: 1, visibility: "public" },
          ],
        },
      ],
      end_of_runner_turn: [
        {
          capabilityKey: taggedDeparture,
          addressability: ["plan", "action", "quote", "debug"],
          mandatory: true,
          condition: { kind: "runner_is_tagged" },
          effects: [
            { kind: "trash_source", preventable: false, visibility: "public" },
          ],
        },
      ],
    },
    modifiers: [
      {
        kind: "agenda_difficulty",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "corp",
        visibility: "public",
        appliesTo: { cardType: "agenda", corpScoredSameTitle: true },
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r029",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R029",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
