import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(656),
    title: "On Standby",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, put 5 credits from the bank on it.\n\nPay the rez costs of your ICE using as many credits from this agenda as possible before using other sources. Use multiple scored copies in scoring order, oldest first.",
    localizations: {
      fr: {
        title: "En veille",
        rulesText:
          "Lorsque vous marquez cet Agenda, placez-y 5 crédits de la banque.\n\nPour payer le rez de vos glaces, utilisez autant de crédits de cet Agenda que possible avant d’utiliser d’autres sources. Utilisez les exemplaires marqués dans l’ordre où vous les avez marqués, du plus ancien au plus récent.",
      },
      de: {
        title: "Auf Abruf",
        rulesText:
          "Wenn du diese Agenda wertest, lege 5 Credits aus der Bank darauf.\n\nBezahle ICE-Rezkosten zuerst mit so vielen Credits dieser Agenda wie möglich. Verwende mehrere gewertete Exemplare in Wertungsreihenfolge, älteste zuerst.",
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
      subtypes: ["asset"],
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
