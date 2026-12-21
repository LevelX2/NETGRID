import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(111),
    title: "Underworld Mole",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner installed any resources during his or her last turn. Trace 4 — If trace is successful, trash a resource Runner installed during his or her last turn and give Runner a tag.",
    localizations: {
      fr: {
        title: "Taupe de la pègre",
        rulesText:
          "Ne jouez cette carte que si le Runner a installé au moins une ressource lors de son dernier tour. Trace 4 — Si la Trace réussit, effacez une ressource que le Runner a installée lors de son dernier tour et donnez-lui un tag.",
      },
      de: {
        title: "Unterweltspitzel",
        rulesText:
          "Spiele diese Karte nur, falls der Runner während seines letzten Zuges Ressourcen installiert hat.\n\nTrace 4 – Trashe bei erfolgreichem Trace eine Ressource, die der Runner während seines letzten Zuges installiert hat, und gib ihm einen Tag.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_053_underworld-mole",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["gray_ops"],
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
        capabilityKey: capabilityKey(
          "on_play_trace_trash_recent_resource_add_tag",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_installed_resource_last_turn",
        },
        effects: [
          {
            kind: "trace",
            visibility: "public",
            onSuccess: [
              {
                kind: "trash_runner_resource_and_add_tag",
                target: "runner_resource_installed_last_turn",
                visibility: "public",
              },
            ],
            traceLimit: 4,
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "resource_denial" },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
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
        roleDetail: "resource_install_retaliatory_trace_tag_source",
        evidenceProfile: "resource_install_retaliatory_trace_tag_source",
        confidence: "medium",
        rationale:
          "Operations Semantic Review v2: conditional_trace_tag_source / resource_trash. Review-v2-Rolle trace_tag_source wird als validierbare Hauptrolle enabler mit roleDetail gespeichert.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.tag_trace_punish",
        role: "support_tool",
        roleDetail: "trace_success_recent_resource_trash",
        evidenceProfile: "trace_success_recent_resource_trash",
        confidence: "medium",
        rationale:
          "Operations Semantic Review v2: conditional_trace_tag_source / resource_trash. Review-v2-Rolle disruption_tool wird als validierbare Hauptrolle support_tool mit roleDetail gespeichert.",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_trace_trash_recent_resource_add_tag",
        ),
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
          {
            kind: "target_preference",
            purpose: "trash_recently_installed_runner_resource",
            preferences: [
              "best_cards_for_current_plan",
              "best_cards_for_current_state",
            ],
            avoid: ["unknown_low_information_target"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_053_underworld-mole",
      setId: "proteus",
      collectorNumber: "P053",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
