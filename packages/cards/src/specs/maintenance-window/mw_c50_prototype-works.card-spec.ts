import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(721),
    title: "Kern & Sons",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("overload_place_advancement"),
        actionLabel: "Overload: place 2 advancement counters",
      },
    ],
    rulesText:
      "When you rez this card and at the start of your turn, refill its pool to 2 credits. Use these credits only to pay for basic advance actions.\nOverload: At the start of your turn, pay 2 credits and forgo your first action to place 2 advancement counters on one of your advanceable cards already installed at the start of this turn.\nMaintenance: 1 action + 2 credits.",
    localizations: {
      fr: {
        title: "Kern & Sons",
        rulesText:
          "Lorsque vous rezzez cette carte et au début de votre tour, complétez sa réserve jusqu’à 2 crédits. N’utilisez ces crédits que pour payer des actions de base d’avancement.\nSurcharge : au début de votre tour, payez 2 crédits et renoncez à votre première action pour placer 2 pions d’avancement sur l’une de vos cartes pouvant être avancées et déjà installées au début de ce tour.\nMaintenance : 1 action + 2 crédits.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("overload_place_advancement"),
            actionLabel: "Surcharge : placer 2 pions d’avancement",
          },
        ],
      },
      de: {
        title: "Kern & Söhne",
        capabilityText: [
          {
            capabilityKey: capabilityKey("overload_place_advancement"),
            actionLabel: "Überlastung: 2 Entwicklungsmarker legen",
          },
        ],
        rulesText:
          "Fülle beim Rezzen und zu Beginn deines Zuges das Guthaben dieser Karte auf 2 Credits auf. Du darfst es nur für die Grundaktion Entwickeln verwenden.\nÜberlastung: Zahle zu Beginn deines Zuges 2 Credits und verzichte auf deine erste Aktion. Lege 2 Entwicklungsmarker auf 1 eigene, bereits zu Zugbeginn installierte entwickelbare Karte.\nWartung: 1 Aktion + 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-0b4bd54e-259c-462d-b7ef-60d3d736a6ea:7bc9e40dd9a93ca7b5ee983ebe6a93131b50db606c66bbd7fe1efacc7e213f35",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/maintenance-state.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "basic_advance_cost",
        operation: "reduce",
        amount: 1,
        firstActionsPerTurn: 2,
        hostedCreditCapacity: 2,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
      },
    ],
    uniqueDirectLongtail: {
      capabilityKey: capabilityKey("overload_place_advancement"),
      addressability: ["plan", "choice", "quote", "debug"],
      kind: "corp_start_overload_advance",
      creditCost: 2,
      advancement: 2,
      visibility: "public",
    },
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c50",
      setId: "maintenance-window",
      collectorNumber: "MW-C50",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
