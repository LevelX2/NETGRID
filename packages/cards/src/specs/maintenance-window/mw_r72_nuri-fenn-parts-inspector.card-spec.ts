import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1244),
    title: "Nuri Fenn, Parts Inspector",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Draw 2 cards. Then discard 1 card of your choice from your hand and gain 1 credit.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_draw_discard_gain",
        ),
        actionLabel: "Draw 2 cards, discard 1 card and gain 1 credit",
      },
    ],
    localizations: {
      fr: {
        title: "Nuri Fenn, inspecteur des pièces",
        rulesText:
          "1 action : Piochez 2 cartes. Puis défaussez 1 carte de votre choix de votre main et gagnez 1 crédit.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_runner_main_draw_discard_gain"),
            actionLabel: "Piocher 2 cartes, défausser 1 carte et gagner 1 crédit",
          },
        ],
      },
      de: {
        title: "Nuri Fenn, Teileprüfer",
        rulesText:
          "1 Aktion: Ziehe 2 Karten. Wirf danach 1 Karte deiner Wahl aus deiner Hand ab und erhalte 1 Credit.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_draw_discard_gain",
            ),
            actionLabel:
              "2 Karten ziehen, 1 Karte abwerfen und 1 Credit erhalten",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-ae4531cc-4bc8-4c4c-b305-7f308c2822f3:2d4261886fc9f3fd3dc325c450445ec008aec8a435212c86457ce903e296df7f",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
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
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_draw_discard_gain",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
          {
            kind: "discard_from_grip",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r72",
      setId: "maintenance-window",
      collectorNumber: "MW-R72",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
