import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(295),
    title: "Desperate Competitor",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText:
      "“Second place is good, too.”\n“You don’t understand the business model.”",
    rulesText:
      "Play only if you liberated any Gray Ops agendas this turn.\nScore 1 agenda point.",
    localizations: {
      fr: {
        title: "Concurrent désespéré",
        flavorText:
          "« Deuxième, c’est bien aussi. »\n« Vous n’avez pas compris notre métier. »",
        rulesText:
          "Ne jouez cette carte que si vous avez libéré au moins un Agenda Opération grise ce tour-ci.\nMarquez 1 point d’Agenda.",
      },
      de: {
        title: "Verzweifelter Konkurrent",
        flavorText:
          "„Zweiter ist doch auch gut.“\n„Sie verstehen das Geschäftsmodell nicht.“",
        rulesText:
          "Spiele diese Karte nur, wenn du in diesem Zug eine Gray-Ops-Agenda befreit hast.\nErziele 1 Agendapunkt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_083_desperate-competitor",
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
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_gain_runner_event_agenda_point",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_liberated_agenda_subtype_this_turn",
          subtype: "gray_ops",
        },
        effects: [
          {
            kind: "gain_runner_event_agenda_point",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "score_now" },
      { kind: "strategic_role", role: "payoff_anchor" },
      {
        kind: "line_support",
        lineKey: "score_closeout",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_083_desperate-competitor",
      setId: "originalset-v1",
      collectorNumber: "083",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
