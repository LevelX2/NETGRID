import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(327),
    title: "Terrorist Reprisal",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if the Corp scored any Black Ops agendas during its last turn.\nThe Corp discards five cards at random.",
    localizations: {
      fr: {
        title: "Représailles terroristes",
        rulesText:
          "Ne jouez cette carte que si la Corpo a marqué au moins un Agenda Opération secrète lors de son dernier tour.\nLa Corpo défausse cinq cartes au hasard.",
      },
      de: {
        title: "Die Quittung kommt",
        rulesText:
          "Spiele diese Karte nur, wenn die Korp in ihrem letzten Zug eine Black-Ops-Agenda gewertet hat.\nDie Korp wirft zufällig fünf Karten ab.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_115_terrorist-reprisal",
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
      playCost: {
        kind: "fixed",
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_corp_random_discard_from_hq",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "corp_scored_agenda_subtype_last_turn",
          subtype: "black_ops",
        },
        effects: [
          {
            kind: "corp_random_discard_from_hq",
            count: 5,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "pressure_hq",
      },
      {
        kind: "plan_role",
        role: "random_discard_pressure",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_115_terrorist-reprisal",
      setId: "originalset-v1",
      collectorNumber: "115",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
