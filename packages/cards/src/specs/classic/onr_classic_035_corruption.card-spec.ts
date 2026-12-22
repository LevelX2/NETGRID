import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(39),
    title: "Corruption",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if at least one agenda you stole this turn is in your score area.\n\nLose all points on those agendas. The Corp scores that many agenda points. Gain [10] per point lost this way. The Corp gives you a tag.",
    localizations: {
      fr: {
        title: "Corruption",
        rulesText:
          "Ne jouez cette carte que si vous avez volé au moins un Agenda ce tour-ci.\n\nPerdez tous les points d’Agenda marqués ce tour-ci. La Corpo marque autant de points d’Agenda. Gagnez [10] par point d’Agenda perdu de cette manière, puis la Corpo vous donne un tag.",
      },
      de: {
        title: "Bestechlich",
        rulesText:
          "Nur spielbar, wenn mindestens eine in diesem Zug gestohlene Agenda in deiner Wertungszone liegt.\n\nVerliere alle Punkte auf diesen Agenden. Die Korp erhält ebenso viele Agendapunkte. Erhalte je verlorenem Punkt 10 Credits. Die Korp gibt dir einen Tag.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_035_corruption",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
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
    runnerEventLongtail: {
      capabilityKey: capabilityKey(
        "transfer_agenda_points_for_credits_and_tag",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "runner_corruption_agenda_point_transfer",
      creditsPerAgendaPoint: 10,
      tagRunner: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "convert_recent_agenda_points_to_economy",
      },
      {
        kind: "strategic_exchange",
        exchange: "score_progress",
      },
      {
        kind: "strategic_exchange",
        exchange: "self_tag",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "critical",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "loss_condition",
        severity: "high",
        rationale:
          "Transferred agenda points can immediately put the Corp at the winning threshold.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_035_corruption",
      setId: "classic",
      collectorNumber: "C035",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
