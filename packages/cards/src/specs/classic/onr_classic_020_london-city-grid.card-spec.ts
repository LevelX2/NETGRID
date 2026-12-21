import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(24),
    title: "London City Grid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Runner must pay [1], in addition to the normal cost, to use each subroutine of a noisy icebreaker during runs on this fort.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      fr: {
        title: "Réseau urbain de Londres",
        rulesText:
          "Lors d’un piratage de ce fort, le Runner doit payer [1] en plus du coût normal pour chaque routine d’un brise-glace Bruyant qu’il utilise.\n\nRezzez une région dès que vous l’installez. N’installez une région que si vous pouvez payer son coût de rez. Une seule région peut être installée par fort. Effacez les régions plus anciennes.",
      },
      de: {
        title: "Stadtnetz London",
        rulesText:
          "Für jede Subroutine eines auffälligen Icebreakers, die der Runner während eines Runs auf diesen Datenfort nutzt, muss er zusätzlich zu den normalen Kosten [1] zahlen.\n\nRezze eine Region bei der Installation. Installiere sie nur, wenn du ihre Rezkosten bezahlen kannst. Pro Datenfort darf nur eine Region installiert sein; trashe ältere Regionen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_020_london-city-grid",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["region"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 6,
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
        kind: "break_ability_use_cost",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        side: "corp",
        visibility: "public",
        appliesTo: {
          cardType: "ice",
        },
        appliesToRunner: {
          cardType: "program",
          subtype: "noisy",
        },
        sameServerAsSource: true,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "plan_role",
        role: "protect_remote",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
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
        roleDetail: "fort_bound_noisy_breaker_ability_tax",
        confidence: "medium",
        rationale:
          "Taxes Noisy breaker ability use on the installed fort; placement may protect a central or a remote.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_020_london-city-grid",
      setId: "classic",
      collectorNumber: "C020",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
