import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(562),
    title: "Antiquated Interface Routines",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“The doorman has the key.”\n“Where’s he?”\n“Retired in ’87.”",
    rulesText: "All ice on this fort has +1 strength.",
    localizations: {
      fr: {
        title: "Routines d’interface vétustes",
        flavorText:
          "« Le gardien a la clé. »\n« Et il est où ? »\n« À la retraite depuis 87. »",
        rulesText:
          "Toutes les glaces qui protègent ce fort gagnent +1 en force.",
      },
      de: {
        title: "Veraltete Schnittstellenroutinen",
        flavorText:
          "„Den Schlüssel hat der Pförtner.“\n„Und wo ist der?“\n„Seit ’87 in Rente.“",
        rulesText: "Alle ICE auf diesem Datenfort haben +1 Stärke.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_350_antiquated-interface-routines",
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
        rezCost: 2,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: {
          side: "corp",
          cardType: "ice",
          sameServerAsSource: true,
        },
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.ice_tax_glacier",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "fort_ice_strength_support",
        confidence: "medium",
        rationale:
          "Fort-wide ICE strength support increases break cost and supports tax/glacier.",
      },
      {
        kind: "remote_role",
        role: "ice_modifier",
        threatLevel: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_350_antiquated-interface-routines",
      setId: "originalset-v1",
      collectorNumber: "350",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
