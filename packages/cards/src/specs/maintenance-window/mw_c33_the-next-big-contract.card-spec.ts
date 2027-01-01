import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(688),
    title: "The Next Big Contract",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, gain 2 credits for each agenda point in your score area after scoring it, including this agenda’s point.",
    flavorText: "“We’ll discuss the next contract on the way.”",
    localizations: {
      fr: {
        title: "Le prochain gros contrat",
        rulesText:
          "Lorsque vous marquez cet Agenda, gagnez 2 crédits par point d’Agenda dans votre zone de score après l’avoir marqué, y compris le point de cet Agenda.",
        flavorText: "« Nous parlerons du prochain contrat en route. »",
      },
      de: {
        title: "Der nächste Großauftrag",
        rulesText:
          "Wenn du diese Agenda wertest, erhalte 2 Credits für jeden Agendapunkt in deinem Punktebereich nach dieser Wertung, einschließlich des Punkts dieser Agenda.",
        flavorText: "„Den nächsten Auftrag besprechen wir auf dem Weg.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-c33" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-af5ec7a6-7257-4784-a1bb-bb6968d8b42e:98b0b19670f54d2f50541abcec52091987adeacc9207881c0e6907fcdec4b16e",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 1,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("scored_agenda_gain_credits_per_scored_agenda_point_on_score"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "gain_credits_on_score",
      recipient: "corp",
      amount: 2,
      per: { of: "corp_score_area_agenda_points" },
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_scoring_remote" },
      { kind: "plan_role", role: "score_next_turn" },
      { kind: "tactic_interpretation", signal: "economy.card", use: "economy.card" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c33",
      setId: "maintenance-window",
      collectorNumber: "MW-C33",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
