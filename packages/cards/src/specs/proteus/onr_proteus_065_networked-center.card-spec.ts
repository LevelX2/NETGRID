import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(123),
    title: "Networked Center",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The difficulty of Gray Ops agendas installed in this fort is reduced by 1.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      fr: {
        title: "Centre en réseau",
        rulesText:
          "La difficulté des Agendas Opération grise installés dans ce fort est réduite de 1.\n\nRezzez une région lorsque vous l’installez. N’installez une région que si vous pouvez payer son coût de rez. Il ne peut y avoir qu’une région installée par fort. Effacez les régions plus anciennes.",
      },
      de: {
        title: "Vernetzte Zentrale",
        rulesText:
          "Die Entwicklungsanforderung von Agenden des Typs Graue Operation in diesem Datenfort ist um 1 reduziert.\n\nRezze eine Region bei der Installation. Installiere sie nur, wenn du ihre Rezkosten bezahlen kannst. Pro Datenfort darf nur eine Region installiert sein; trashe ältere Regionen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_065_networked-center",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["asset", "region"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 3,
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
        kind: "agenda_difficulty",
        operation: "reduce",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: {
          cardType: "agenda",
          subtype: "gray_ops",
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
        role: "scoring_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.remote_scoring",
      },
      {
        kind: "line_support",
        lineKey: "corp.remote_scoring",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "scoring_tool",
        roleDetail: "gray_ops_agenda_difficulty_discount",
        evidenceProfile: "gray_ops_agenda_difficulty_discount",
        confidence: "high",
        rationale:
          "Gray Ops agenda difficulty discount supports remote scoring.",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_065_networked-center",
      setId: "proteus",
      collectorNumber: "P065",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
