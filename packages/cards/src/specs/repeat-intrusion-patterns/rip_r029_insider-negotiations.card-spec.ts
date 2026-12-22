import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1291),
    title: "Insider Negotiations",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action. Offer any number of agenda points you have scored to a Corp. If the Corp accepts, reduce your agenda points and increase the Corp's agenda points appropriately, and trash facedown 6 cards from the top of R&D.",
    localizations: {
      de: {
        title: "Insiderverhandlungen",
        rulesText:
          "Erhalte eine Aktion. Biete einer Korp beliebig viele deiner erzielten Agendapunkte an. Nimmt sie an, übertrage diese Agendapunkte von dir auf die Korp und trashe die obersten 6 Karten von F&E verdeckt.",
      },
      fr: {
        title: "Négociations entre initiés",
        rulesText:
          "Gagnez une action. Offrez à la Corpo un nombre quelconque de points d’Agenda que vous avez marqués.\nSi elle accepte, réduisez vos points d’Agenda et augmentez les siens en conséquence, puis effacez face cachée 6 cartes du sommet de la R&D.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r029--insiderverhandlungen--insider-negotiations",
        note: "Original-PDF Runner S. 4, Zeile 2 Spalte 1. Nur Punkte aus der eigenen ScoreArea sind als Angebot verfügbar, keine separat erhaltenen Bonuspunkte. Bei Annahme nach Transfer bis zum Ende des kurzen F&E verdeckt trashen, dann den Sieg prüfen.",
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
        kind: "on_play",
        capabilityKey: capabilityKey(
          "negotiate_scored_points_for_facedown_rd_trash",
        ),
        addressability: ["action", "choice", "plan", "debug"],
        costs: "printed",
        effects: [
          {
            kind: "gain_actions",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
          {
            kind: "negotiated_exchange",
            transfer: "initiator_scored_points_to_responder",
            consideration: "trash_top_corp_rd_facedown",
            maximumTrash: 6,
            minimumTargets: 0,
            maximumTargets: 0,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r029",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R029",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
