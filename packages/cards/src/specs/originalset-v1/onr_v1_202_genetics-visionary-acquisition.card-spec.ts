import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(414),
    title: "Genetics-Visionary Acquisition",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Difficulty of Research agendas is reduced by 1.",
    localizations: {
      fr: {
        title: "Recrutement de visionnaires en génétique",
        rulesText:
          "La difficulté des Agendas de type Recherche est réduite de 1.",
      },
      de: {
        title: "Genetikpionier-Abwerbung",
        rulesText:
          "Der Entwicklungsbedarf von Agenden mit dem Untertyp Forschung ist um 1 reduziert.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_202_genetics-visionary-acquisition",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray-ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 1,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    modifiers: [
      {
        kind: "agenda_difficulty",
        operation: "reduce",
        amount: 1,
        activeWhile: "scored",
        sourceZone: "corp_scored_agenda",
        side: "corp",
        visibility: "public",
        appliesTo: {
          cardType: "agenda",
          subtype: "research",
        },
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
        kind: "strategy_anchor",
        strategyKey: "corp.fast_advance",
      },
      {
        kind: "line_support",
        lineKey: "corp.fast_advance",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.fast_advance",
        role: "enabler",
        roleDetail: "research_difficulty_enabler",
        confidence: "medium",
        rationale:
          "Agenda Semantic Review v1 maps Genetics-Visionary Acquisition to corp.fast_advance as enabler/research_difficulty_enabler.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_202_genetics-visionary-acquisition",
      setId: "originalset-v1",
      collectorNumber: "202",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
