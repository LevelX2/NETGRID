import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(110),
    title: "Schlaghund Pointers",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if the Runner has attempted a run this game.\n\nTrace 3 – If successful, give the Runner a tag. Pay [1] in addition to the normal cost for each point of trace above 0.",
    localizations: {
      fr: {
        title: "Balises Schlaghund",
        rulesText:
          "Ne jouez cette carte que si le Runner a tenté un piratage au cours de cette partie.\n\nTrace 3 — Si la Trace réussit, donnez un tag au Runner. Payez [1] en plus du coût normal pour chaque point de Trace au-delà de 0.",
      },
      de: {
        title: "Schlaghund-Peiler",
        rulesText:
          "Spiele diese Karte nur, falls der Runner in diesem Spiel einen Run versucht hat.\n\nTrace 3 – Gib dem Runner bei erfolgreichem Trace einen Tag. Zahle zusätzlich zu den normalen Kosten für jeden Trace-Punkt über 0 weitere [1].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_052_schlaghund-pointers",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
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
        credits: 6,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_variable_trace_add_tag"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_attempted_run_this_game",
          minimumRuns: 1,
        },
        effects: [
          {
            kind: "trace",
            visibility: "public",
            onSuccess: [
              {
                kind: "add_tags",
                recipient: "runner",
                amount: 1,
                visibility: "public",
              },
            ],
            additionalPlayCostPerTraceLimitPointAboveZero: 1,
            traceLimit: 3,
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
        role: "conditional_trace_tag_source",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.tag_trace_punish",
      },
      {
        kind: "line_support",
        lineKey: "corp.tag_trace_punish",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.tag_trace_punish",
        role: "enabler",
        roleDetail: "paid_trace_tag_source",
        evidenceProfile: "paid_trace_tag_source",
        confidence: "medium",
        rationale:
          "Operations Semantic Review v2: paid_trace_tag_source. Review-v2-Rolle trace_tag_source wird als validierbare Hauptrolle enabler mit roleDetail gespeichert.",
      },
      {
        kind: "risk_interpretation",
        risk: "trace_play_cost_reserve",
        severity: "medium",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("on_play_variable_trace_add_tag"),
        annotations: [
          {
            kind: "strategy_support",
            strategyKey: "corp.tag_trace_punish",
            role: "anchor_evidence",
            roleDetail: "anchor_evidence_tag_source",
            evidenceAnchor: "tag.source",
            confidence: "high",
          },
          {
            kind: "strategy_support",
            strategyKey: "corp.tag_trace_punish",
            role: "anchor_evidence",
            roleDetail: "anchor_evidence_trace_source",
            evidenceAnchor: "trace.source",
            confidence: "high",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_052_schlaghund-pointers",
      setId: "proteus",
      collectorNumber: "P052",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
