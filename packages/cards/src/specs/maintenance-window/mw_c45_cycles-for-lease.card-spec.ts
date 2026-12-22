import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(706),
    title: "Cycles for Lease",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of the Runner’s turn, place 2 credits from the bank on Cycles for Lease.\nAfter each successful run on this fort, remove all credits from Cycles for Lease.\nAt the start of your turn, take all credits from it into your credit pool.",
    flavorText: "The uninterrupted minutes had found a buyer.",
    localizations: {
      fr: {
        title: "Cycles à louer",
        rulesText:
          "Au début du tour du Runner, placez 2 crédits de la banque sur Cycles à louer.\nAprès chaque piratage réussi de ce fort, retirez tous les crédits de Cycles à louer.\nAu début de votre tour, prenez tous les crédits qui s’y trouvent et ajoutez-les à votre réserve.",
        flavorText: "Les minutes sans interruption avaient trouvé preneur.",
      },
      de: {
        title: "Rechenzeit zu vermieten",
        rulesText:
          "Zu Beginn des Runnerzugs lege 2 Credits aus der Bank auf diese Karte. Nach jedem erfolgreichen Run auf dieses Fort entferne alle Credits von dieser Karte. Zu Beginn deines Zuges nimm alle Credits von ihr in deinen Vorrat.",
        flavorText: "Ungestörte Minuten hatten einen Käufer gefunden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d3ed16c0-d271-4aca-802f-32c50d9259a1:bee1542a94c9792481f0b7355520584acbdf32abac6d7571fef5b6e66919b9e5",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["transactions"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_runner_start_corp_fort_income_bank: {
        amount: 2,
        clearOn: "successful_run_on_source_fort",
        visibility: "public",
      },
      start_of_corp_turn: [
        {
          simultaneousResolution: { kind: "order_independent_between_copies" },
          condition: { kind: "source_has_hosted_credits" },
          effects: [
            {
              kind: "take_hosted_credits",
              source: "source",
              recipient: "controller",
              mode: "all",
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_asset_economy" },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "engine_anchor",
        roleDetail: "installed_economy_engine",
        confidence: "medium",
        rationale:
          "Banks public credits at Runner turn start and risks losing the whole bank to a successful run on its fort. Future payouts are income projections, never funding for current setup.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c45",
      setId: "maintenance-window",
      collectorNumber: "MW-C45",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
