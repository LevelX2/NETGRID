import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(518),
    title: "Trojan Horse",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner stole any agendas during his or her last turn. Give Runner a tag.",
    localizations: {
      fr: {
        title: "Cheval de Troie",
        rulesText:
          "Ne jouez cette carte que si le Runner a volé au moins un Agenda lors de son dernier tour. Donnez-lui un tag.",
      },
      de: {
        title: "Trojanisches Pferd",
        rulesText:
          "Spiele diese Karte nur, falls der Runner während seines letzten Zuges Agenden gestohlen hat. Gib dem Runner einen Tag.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_306_trojan-horse",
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
    corpUtility: {
      capabilityKey: capabilityKey("corp_utility_encounter_tag"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "encounter_tag",
      visibility: "public",
    },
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
        roleDetail: "retaliatory_agenda_stolen_tag_source",
        confidence: "medium",
        rationale:
          "Operations Semantic Review v2: retaliatory_tag_source. Review-v2-Rolle tag_source_enabler wird als validierbare Hauptrolle enabler mit roleDetail gespeichert.",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("corp_utility_encounter_tag"),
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
      printingId: "onr_v1_306_trojan-horse",
      setId: "originalset-v1",
      collectorNumber: "306",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
