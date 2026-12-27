import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(106),
    title: "Data Sifters",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner trashed any nodes during his or her last turn. Give Runner a tag.",
    flavorText: "“The eraser has fingerprints on it.”",
    localizations: {
      fr: {
        title: "Tamiseurs de données",
        rulesText:
          "Ne jouez cette carte que si le Runner a effacé au moins un nœud lors de son dernier tour. Donnez un tag au Runner.",
        flavorText: "« Il y a des empreintes sur la gomme. »",
      },
      de: {
        title: "Datensieber",
        rulesText:
          "Spiele diese Karte nur, falls der Runner während seines letzten Zuges mindestens einen Node getrasht hat. Gib dem Runner einen Tag.",
        flavorText: "„Fingerabdrücke. Auf dem Radiergummi.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_048_data-sifters",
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
        credits: 4,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_tag_after_runner_trashed_node"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_trashed_node_last_turn",
        },
        effects: [
          {
            kind: "add_tags",
            recipient: "runner",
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
      {
        kind: "strategic_role",
        role: "enabler",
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
        roleDetail: "retaliatory_node_trash_tag_source",
        evidenceProfile: "retaliatory_node_trash_tag_source",
        confidence: "medium",
        rationale:
          "Operations Semantic Review v2: retaliatory_tag_source. Review-v2-Rolle tag_source_enabler wird als validierbare Hauptrolle enabler mit roleDetail gespeichert.",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("on_play_tag_after_runner_trashed_node"),
        annotations: [
          {
            kind: "strategy_support",
            strategyKey: "corp.tag_trace_punish",
            role: "anchor_evidence",
            roleDetail: "anchor_evidence_tag_source",
            evidenceAnchor: "tag.source",
            confidence: "high",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_048_data-sifters",
      setId: "proteus",
      collectorNumber: "P048",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
