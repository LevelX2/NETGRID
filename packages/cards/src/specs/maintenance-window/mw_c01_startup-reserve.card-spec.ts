import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(656),
    title: "Startup Reserve",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score Startup Reserve, put 5 credits from the bank on this agenda.\n\nPay the rez costs of your ice using as many credits from this agenda as possible before using other sources. Use multiple scored Startup Reserves in scoring order, oldest first.",
    localizations: {
      de: {
        title: "Anlaufreserve",
        rulesText:
          "Wenn du Anlaufreserve wertest, lege 5 Credits aus der Bank auf diese Agenda.\n\nBezahle die Rezkosten deiner ICE zuerst mit so vielen Credits von dieser Agenda wie möglich. Verwende mehrere gewertete Anlaufreserven in Wertungsreihenfolge, älteste zuerst.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-c01" },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c01:ea6ea03bb9dcde9fed2088533b30724cdb58979f2b09f8b413760f55bd05878b",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_score: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 5,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      counterType: "bit",
      usableFor: ["rez_ice"],
      availability: "corp_scored",
      onEmpty: "retain",
      spendPolicy: "automatic_scoring_order",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_scoring_remote" },
      { kind: "plan_role", role: "score_next_turn" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c01",
      setId: "maintenance-window",
      collectorNumber: "MW-C01",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
