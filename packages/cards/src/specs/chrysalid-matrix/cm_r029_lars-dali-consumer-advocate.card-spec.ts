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
      "At the start of each of your turns, lose [2] and forgo your next action. If you have one or more tags at the end of any of your turns, trash Lars Dali, Consumer Advocate. That trashing cannot be prevented. If the Corp has already scored any agenda of a particular name, all agendas with that name get +2 difficulty.\n\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    capabilityText: [
      {
        capabilityKey: taggedDeparture,
        actionLabel: "Trash Lars if still tagged (cannot be prevented)",
      },
    ],
    localizations: {
      de: {
        title: "Lars Dali, Verbraucherschützer",
        rulesText:
          "Verliere zu Beginn jedes deiner Züge [2] und verzichte auf deine nächste Aktion. Hast du am Ende deines Zuges mindestens einen Tag, trashe Lars Dali. Dieser Trash kann nicht verhindert werden.\n\nHat die Korp bereits eine Agenda eines bestimmten Namens gewertet, erhöht sich der Entwicklungsbedarf aller Agenden dieses Namens um 2.\n\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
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
