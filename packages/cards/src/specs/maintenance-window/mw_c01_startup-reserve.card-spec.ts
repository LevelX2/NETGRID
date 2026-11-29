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
      "When you score Startup Reserve, put 5 credits from the bank on this agenda.\n\nYou may use these credits to pay the rez costs of your ice.",
    localizations: {
      de: {
        title: "Anlaufreserve",
        rulesText:
          "Wenn du Anlaufreserve wertest, lege 5 Credits aus der Bank auf diese Agenda.\n\nDu darfst diese Credits zum Bezahlen der Rezkosten deiner ICE verwenden.",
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
          "studio:card:mw-c01:158834a613d6bd9c992285100b155691488462e090857fa814dac2c05657419f",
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
